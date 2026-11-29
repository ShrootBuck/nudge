"use client";

import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { MAX_PROBLEM_INPUT_LENGTH } from "@/lib/codeforces-problem";
import { requestProblem } from "./actions";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" disabled={pending} className="w-full">
      {pending && <Spinner data-icon="inline-start" />}
      {pending ? "Queueing" : "Queue problem"}
    </Button>
  );
}

export default function RequestPage() {
  const [state, formAction] = useActionState(requestProblem, null);
  const [input, setInput] = useState("");
  const currentState = state?.input === input.trim() ? state : null;

  return (
    <main id="main-content" tabIndex={-1} className="pb-16">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <header className="py-12 sm:py-16">
          <h1 className="text-4xl/[1.1] font-medium tracking-[-0.02em] text-balance sm:text-5xl/[1.08]">
            Request a Codeforces problem
          </h1>

          <p className="mt-4 max-w-2xl text-base/7 text-muted-foreground sm:text-lg/8">
            Enter a Codeforces problem ID or URL. Requests queue up for the next
            generation run, but there is no guaranteed completion time.
          </p>
        </header>

        <Card>
          <CardContent>
            <form action={formAction}>
              <FieldGroup>
                <Field data-invalid={!!currentState?.error}>
                  <FieldLabel htmlFor="problem">Problem ID or URL</FieldLabel>
                  <Input
                    id="problem"
                    name="problem"
                    placeholder="123A or a Codeforces problem URL"
                    maxLength={MAX_PROBLEM_INPUT_LENGTH}
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    aria-invalid={!!currentState?.error}
                    aria-describedby={
                      currentState?.error
                        ? "problem-help problem-error"
                        : "problem-help"
                    }
                    autoComplete="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    required
                  />
                  <FieldDescription id="problem-help">
                    Spaces and slashes work too: 123 A, 123/A, or 921/01.
                  </FieldDescription>
                  {currentState?.error && (
                    <FieldError id="problem-error">
                      {currentState.error}
                    </FieldError>
                  )}
                </Field>
                {currentState?.message && (
                  <output aria-live="polite">
                    <Alert role="none">
                      <AlertDescription>
                        <p>{currentState.message}</p>
                        {currentState.problemHref ? (
                          <Link
                            href={currentState.problemHref}
                            className="inline-flex items-center gap-2"
                          >
                            Open the problem page
                            <ArrowUpRight className="size-3.5" />
                          </Link>
                        ) : null}
                      </AlertDescription>
                    </Alert>
                  </output>
                )}

                <SubmitButton />
              </FieldGroup>
            </form>
          </CardContent>
        </Card>

        <section className="mt-16">
          <h2 className="text-lg font-medium">Looking for something else?</h2>
          <p className="mt-2 max-w-2xl text-base/7 text-muted-foreground">
            If you have other questions, found a bug, or want to contribute to
            the project, the contact page has the details.
          </p>
          <Button
            variant="outline"
            nativeButton={false}
            className="mt-6"
            render={<Link href="/contact" />}
          >
            Contact
            <ArrowUpRight data-icon="inline-end" />
          </Button>
        </section>
      </div>
    </main>
  );
}
