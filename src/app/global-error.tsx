"use client";

import ErrorPage from "./error";
import "./globals.css";

export default function GlobalError(props: Parameters<typeof ErrorPage>[0]) {
  return (
    <html lang="en" className="dark">
      <body>
        <ErrorPage {...props} />
      </body>
    </html>
  );
}
