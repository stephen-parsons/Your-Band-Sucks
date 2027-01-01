# Subband API server

Express API with Prisma/Postgres, Redis, Cognito, and S3. Project overview lives in the [root README](../README.md). Production infrastructure is documented in [`../cdk/README.md`](../cdk/README.md).

## Local setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Install and start PostgreSQL 18:

   ```bash
   brew install postgresql@18
   brew services start postgresql@18
   ```

   Confirm it is running with `brew services list | grep postgresql@18` and `psql -d postgres -U your_db_user`. Stop it with `brew services stop postgresql@18`.

3. Create `server/.env`. Set either `DB_URL` or the `DB_*` pieces that [`databaseUrl.ts`](databaseUrl.ts) composes:

   ```
   DB_URL="postgresql://your_db_user:your_db_password@localhost:5432/postgres"
   DB_HOST="localhost"
   DB_USER="your_db_user"
   DB_PASSWORD="your_db_password"
   DB_NAME="postgres"
   DB_PORT="5432"
   ```

   A Homebrew install on this machine usually works with `postgresql://localhost:5432/postgres`.

4. Apply schema and generate the Prisma client:

   ```bash
   npx prisma migrate deploy
   npx prisma generate
   ```

5. In one terminal, compile TypeScript to `dist/` and keep watching:

   ```bash
   npm run watch
   ```

6. In a second terminal, start Express:

   ```bash
   npm start
   ```

   `npm start` runs `node --watch ./bin/www` and listens on port 3000. [`bin/www`](bin/www) loads the compiled files from `dist/`.

Redis is optional. `REDIS_URL` defaults to `redis://localhost:6379`. If the cache is down, [`redis/redis.ts`](redis/redis.ts) logs a warning and the server continues with database fallbacks. To run a local cache:

```bash
brew install redis
brew services start redis
```

Set `NODE_ENV=development` for local logging. `FORCE_COLOR=0` turns off Chalk color output.

## Prisma

Create a new migration after a schema change:

```bash
npx prisma migrate dev --name migration_name
```

Reset the local database:

```bash
npx prisma migrate reset
```

Prisma migrate docs: [https://www.prisma.io/docs/cli/migrate](https://www.prisma.io/docs/cli/migrate)

## Docker

Install Docker Desktop, then from `server/`:

```bash
docker compose up -d
```

Stop local Postgres and Redis before composing so the containers can bind the same ports. Docker hot reload is still off. Rebuild only the API container with:

```bash
docker compose up -d --build server
```

Compose reads these from `.env`:

```
DB_USER="your_db_user"
DB_PASSWORD="your_db_password"
DB_NAME="band-app"
DB_PORT="5432"
EXTERNAL_DB_PORT="5433"
```

[`docker-compose.yml`](docker-compose.yml) overrides `DB_URL` and `REDIS_URL` to the Compose service names.

## AWS

Presigned S3 URLs and Cognito lookups need AWS access. Use a development account, then:

1. Install the CLI: `brew install awscli`. Confirm with `which aws`.
2. Run `aws configure sso` with the account details.
3. Run `aws sso login --profile your_profile`, or set a default profile in `~/.aws/config`.
4. Run `aws sts get-caller-identity` to confirm the session.

Local AWS calls use the IAM user `local-api-service`. Copy that user's access keys from the AWS console into `.env`.

CDK deploys Fargate, RDS, Redis, the load balancer, and DNS. See [`../cdk/README.md`](../cdk/README.md). CDK also reads identifiers from the bottom of `server/.env` (`AWS_ACCOUNT_ID`, DNS, hosted zone, and related values).

### Environment variables

```
COGNITO_USER_POOL_ID="pool-id"
COGNITO_CLIENT_ID="client-id"
COGNITO_IDENTITY_POOL_ID="identity-pool-id"
S3_IMAGES_BUCKET="images-bucket"
S3_AUDIO_FILES_BUCKET="audio-bucket"
AWS_REGION="us-west-1"

IAM_USER_AWS_ACCESS_KEY_ID="access_key_id"
IAM_USER_AWS_SECRET_ACCESS_KEY="access_key"

REDIS_URL="redis://localhost:6379"
API_URL="http://localhost:3000"
WEB_ALLOWED_ORIGINS="https://stephenparsons.dev"
```

`API_URL` is used by the ping helper. `WEB_ALLOWED_ORIGINS` is a comma-separated list of browser origins allowed to call the public web routes.

## API testing

`npm run ping` signs in the Cognito test user and calls an endpoint. Add these to `.env` along with the AWS and Cognito values above:

```
COGNITO_TEST_USER_NAME="test_user_name"
COGNITO_TEST_USER_PASSWORD="test_user_password"
```

```bash
npm run ping -- --path=/path/to/api
npm run ping -- --path=/posts/like --method=POST --body='{"liked":true,"songId":3}'
```

## Troubleshooting

If `psql` is missing from `PATH` after a Homebrew install, add the keg path and reload the shell:

```bash
export PATH="/opt/homebrew/opt/postgresql@18/bin:$PATH"
```

Use the PostgreSQL version you installed.
