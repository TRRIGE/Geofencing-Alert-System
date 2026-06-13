# Build stage
FROM golang:1.21-alpine AS builder

WORKDIR /app

# Install git/certs for any external package fetches
RUN apk add --no-cache git ca-certificates

# Copy all source files first (needed for go mod tidy to resolve imports)
COPY . .

# Generate go.sum and download dependencies
RUN go mod tidy && go mod download

# Build statically linked binary
RUN CGO_ENABLED=0 GOOS=linux go build -a -installsuffix cgo -o main ./cmd/server

# Final lightweight stage
FROM alpine:latest

RUN apk --no-cache add ca-certificates tzdata

WORKDIR /root/

# Copy compiled binary from builder stage
COPY --from=builder /app/main .

# Expose port
EXPOSE 8080

# Command to run
CMD ["./main"]
