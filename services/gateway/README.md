# Gateway Service

This is the API Gateway/Backend for Frontend (BFF) service for SteadySelf.

## Purpose
- External entrypoint for mobile applications
- Will proxy requests to internal microservices
- Handles authentication, rate limiting, and request routing

## Current Status
Currently exposes only a health check endpoint. Will be expanded to proxy to internal services.

## Endpoints
- `GET /health` - Service health check
