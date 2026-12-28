# MongoDB Connection

The app reads its MongoDB settings from a `.env` file through `src/config.js`. Nothing is hard-coded in the routers.

## Settings

| Variable          | Description                | Default  |
|-------------------|----------------------------|----------|
| `MONGODB_URI`     | MongoDB connection string  | required |
| `MONGODB_DB_NAME` | Database name              | `Tronics` |
| `SESSION_SECRET`  | Signs the login cookie (not a MongoDB setting) | random per start |

Create your `.env` from the template:

```bash
cp .env.sample .env
```

## Connection strings

| Where the app runs  | `MONGODB_URI`                                                          |
|---------------------|------------------------------------------------------------------------|
| Locally (host)      | `mongodb://zerocloud:zerocloud@localhost:27017/?authSource=admin`      |
| In a container      | `mongodb://zerocloud:zerocloud@zerocloud-mongo:27017/?authSource=admin` |

- `zerocloud:zerocloud` is the local development username and password.
- `authSource=admin` is required because the user is defined in the `admin` database.
- `zerocloud-mongo` is the MongoDB container's hostname on the shared container network.

For a hosted cluster such as MongoDB Atlas, use its `mongodb+srv://<username>:<password>@<cluster-host>/?retryWrites=true&w=majority` string instead. Keep real credentials only in `.env`, which is git-ignored.

## Usage in code

```js
const { MongoClient } = require('mongodb');
const config = require('../config'); // loads .env

const client = await MongoClient.connect(config.mongoUri);
const db = client.db(config.mongoDbName);
const sessions = await db.collection('sessions').find().toArray();
await client.close();
```

## Collections

| Collection | Used by                                                                     |
|------------|-----------------------------------------------------------------------------|
| `sessions` | `/sessions` and `/sessions/:id` (read), `/admin` (seeds from `src/data/sessions.json`) |
| `users`    | `/auth/signUp` (creates an account), `/auth/login` (checks it). Each user has `firstName`, `lastName`, a unique lower-case `email`, a salted scrypt `passwordHash` and `createdAt`. While a password reset is pending it also has `passwordReset: { tokenHash, expiresAt }` (a SHA-256 hash of the emailed token, valid for 1 hour; removed when the password is changed). The unique index on `email` (and a lookup index on `passwordReset.tokenHash`) is created on the first sign-up. |
