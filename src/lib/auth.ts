import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import PostgresAdapter from "@auth/pg-adapter";
import { Pool } from "pg";

// Lazy / optional adapter: if DATABASE_URL isn't set yet, we run with
// JWT-only sessions so the rest of the app still boots in dev. Once the
// DB is provisioned and DATABASE_URL is in .env.local, sessions persist
// in Postgres via @auth/pg-adapter.
const databaseUrl = process.env.DATABASE_URL;
const pool = databaseUrl ? new Pool({ connectionString: databaseUrl }) : null;

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: pool ? PostgresAdapter(pool) : undefined,
  providers: [Google],
  session: pool ? { strategy: "database" } : { strategy: "jwt" },
  trustHost: true,
  callbacks: {
    // Expose the integer user id (from the @auth/pg-adapter SERIAL column)
    // on session.user so server components can scope DB queries.
    session({ session, user }) {
      if (session.user && user) {
        session.user.id = String(user.id);
      }
      return session;
    },
  },
});
