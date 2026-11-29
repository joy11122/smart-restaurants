import { auth } from "./auth";
export default auth((request) => {
  if (request.nextUrl.pathname.startsWith("/platform-admin") && request.auth?.user?.platformRole !== "admin") {
    return Response.redirect(new URL("/dashboard?error=forbidden", request.nextUrl));
  }
});
export const config = { matcher: ["/dashboard/:path*", "/platform-admin/:path*"] };
