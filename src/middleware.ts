import { auth } from "@/lib/auth";
import { NextResponse } from "next/server";

// Protect authenticated routes. Unauthenticated visits to these paths
// are bounced back to the marketing page at /, which serves as the
// sign-in prompt point.
export default auth((req) => {
  if (!req.auth) {
    return NextResponse.redirect(new URL("/", req.url));
  }
});

export const config = {
  matcher: ["/new/:path*", "/runs/:path*", "/persona/:path*"],
};
