package database

import (
	"context"
	"log"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

type DB struct {
	Pool *pgxpool.Pool
}

func Connect(ctx context.Context, connStr string) (*DB, error) {
	var pool *pgxpool.Pool
	var err error

	// Try to connect with retry since Postgres container might start after backend
	for i := 0; i < 10; i++ {
		log.Printf("Connecting to database (attempt %d/10)...", i+1)
		pool, err = pgxpool.New(ctx, connStr)
		if err == nil {
			// Ping database to verify connection
			err = pool.Ping(ctx)
			if err == nil {
				log.Println("Successfully connected to the database!")
				return &DB{Pool: pool}, nil
			}
		}
		log.Printf("Failed to connect: %v. Retrying in 3 seconds...", err)
		time.Sleep(3 * time.Second)
	}

	return nil, err
}

func (db *DB) Close() {
	if db.Pool != nil {
		db.Pool.Close()
	}
}
