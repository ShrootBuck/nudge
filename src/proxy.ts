import { type NextRequest, NextResponse } from "next/server";
import {
  parseContestId,
  parseProblemRouteParams,
} from "@/lib/codeforces-problem";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const [, resource, contestId, index] = pathname.split("/");
  let canonicalPath: string;

  if (resource === "problem" && contestId && index) {
    const problem = parseProblemRouteParams({ contestId, index });
    if (!problem) return NextResponse.next();
    canonicalPath = `/problem/${problem.contestId}/${problem.index}`;
  } else if (resource === "contest" && contestId) {
    const id = parseContestId(contestId);
    if (id === null) return NextResponse.next();
    canonicalPath = `/contest/${id}`;
  } else {
    return NextResponse.next();
  }

  if (pathname === canonicalPath) return NextResponse.next();

  const destination = request.nextUrl.clone();
  destination.pathname = canonicalPath;
  return NextResponse.redirect(destination, 308);
}

export const config = {
  matcher: ["/problem/:contestId/:index", "/contest/:contestId"],
};
