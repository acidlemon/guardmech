// Command e2e-setup prepares the database and the login sessions for the browser tests in /e2e.
//
// It drops every table of GUARDMECH_DB_NAME (which must end with "_test"), applies schema.sql,
// registers an owner principal and prints session cookies as JSON.
// It is only for tests and is not part of the release image.
package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"log"
	"net"
	"os"
	"strings"
	"time"

	"github.com/acidlemon/guardmech/backend/app/handler"
	"github.com/acidlemon/guardmech/backend/app/logic/auth"
	"github.com/acidlemon/guardmech/backend/app/logic/membership"
	"github.com/acidlemon/guardmech/backend/app/usecase"
	"github.com/acidlemon/guardmech/backend/app/usecase/payload"
	"github.com/acidlemon/guardmech/backend/db"
	"github.com/acidlemon/guardmech/backend/persistence"
	"github.com/go-sql-driver/mysql"
)

const (
	sessionCookieName = "_guardmech_session" // sessionKey in app/handler/auth.go

	ownerIssuer  = "accounts.google.com"
	ownerSubject = "e2e-owner-subject"
	ownerEmail   = "owner@example.com"
	ownerName    = "E2E Owner"
)

type output struct {
	CookieName string `json:"cookieName"`
	Owner      string `json:"owner"`
	Nobody     string `json:"nobody"`
}

func main() {
	if len(os.Args) != 2 {
		log.Fatal("usage: e2e-setup <path to schema.sql>")
	}
	if err := run(context.Background(), os.Args[1]); err != nil {
		log.Fatal(err)
	}
}

func run(ctx context.Context, schemaPath string) error {
	dbName := os.Getenv("GUARDMECH_DB_NAME")
	if !strings.HasSuffix(dbName, "_test") {
		return fmt.Errorf("GUARDMECH_DB_NAME %q does not end with _test; refusing to drop tables on a non-test database", dbName)
	}

	if err := resetDatabase(ctx, dbName, schemaPath); err != nil {
		return err
	}
	if err := seedOwner(ctx); err != nil {
		return err
	}

	out := output{CookieName: sessionCookieName}
	var err error
	if out.Owner, err = session(ownerSubject, ownerEmail, membership.PermissionOwnerName); err != nil {
		return err
	}
	if out.Nobody, err = session("e2e-nobody-subject", "nobody@example.com"); err != nil {
		return err
	}
	return json.NewEncoder(os.Stdout).Encode(out)
}

func resetDatabase(ctx context.Context, dbName, schemaPath string) error {
	schema, err := os.ReadFile(schemaPath)
	if err != nil {
		return err
	}

	cfg := mysql.NewConfig()
	cfg.User = os.Getenv("GUARDMECH_DB_USER")
	cfg.Passwd = os.Getenv("GUARDMECH_DB_PASSWORD")
	cfg.Net = "tcp"
	cfg.Addr = net.JoinHostPort(os.Getenv("GUARDMECH_DB_HOST"), os.Getenv("GUARDMECH_DB_PORT"))
	cfg.MultiStatements = true
	connector, err := mysql.NewConnector(cfg)
	if err != nil {
		return err
	}
	pool := sql.OpenDB(connector)
	defer pool.Close()

	quoted := "`" + strings.ReplaceAll(dbName, "`", "``") + "`"
	for _, stmt := range []string{
		"DROP DATABASE IF EXISTS " + quoted,
		"CREATE DATABASE " + quoted,
		"USE " + quoted + ";" + string(schema),
	} {
		if _, err := pool.ExecContext(ctx, stmt); err != nil {
			return fmt.Errorf("reset database %s: %w", dbName, err)
		}
	}
	return nil
}

// seedOwner mirrors the first-user setup sequence in usecase.Authentication.VerifyAuth;
// keep in sync when that sequence changes.
func seedOwner(ctx context.Context) error {
	conn, tx, err := db.GetTxConn(ctx)
	if err != nil {
		return err
	}
	defer conn.Close()
	defer tx.AutoRollback()

	cmd := persistence.NewCommand(tx)
	manager := membership.NewManager(persistence.NewQuery(tx))

	pri, oidc, err := manager.CreatePrincipalFromOpenID(ctx, &auth.OpenIDToken{
		Issuer:   ownerIssuer,
		Sub:      ownerSubject,
		Email:    ownerEmail,
		Verified: true,
		Name:     ownerName,
	})
	if err != nil {
		return err
	}
	g, r, perm, err := manager.SetupPrincipalAsOwner(ctx, pri)
	if err != nil {
		return err
	}
	roperm, err := manager.SetupSystemMembership(ctx)
	if err != nil {
		return err
	}

	cmd.SavePermission(ctx, roperm)
	cmd.SavePermission(ctx, perm)
	cmd.SaveRole(ctx, r)
	cmd.SaveGroup(ctx, g)
	cmd.SavePrincipal(ctx, pri)
	cmd.SaveAuthOIDC(ctx, oidc, pri)
	if err := cmd.Error(); err != nil {
		return err
	}
	return tx.Commit()
}

func session(subject, email string, permissions ...string) (string, error) {
	expireAt := time.Now().Add(24 * time.Hour)
	sp := &handler.SessionPayload{
		ExpireAt: expireAt,
		Data: &usecase.IDSession{
			Issuer:  ownerIssuer,
			Subject: subject,
			Email:   email,
			Membership: usecase.MembershipToken{
				NextCheck: expireAt,
				Principal: &payload.SessionPrincipal{Email: email, Permissions: permissions},
			},
		},
	}
	value := sp.String()
	if value == "" {
		return "", fmt.Errorf("failed to serialize the session of %s", email)
	}
	return value, nil
}
