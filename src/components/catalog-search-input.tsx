"use client";

import { Search, X } from "lucide-react";
import { useRef } from "react";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";

export function CatalogSearchInput({
  label,
  placeholder,
  maxLength,
  value,
  isPending,
  onChange,
  onSearch,
}: {
  label: string;
  placeholder: string;
  maxLength: number;
  value: string;
  isPending: boolean;
  onChange: (value: string) => void;
  onSearch: (value: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <search className="min-w-0">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onSearch(inputRef.current?.value ?? value);
        }}
      >
        <InputGroup className="h-10">
          <InputGroupInput
            ref={inputRef}
            name="q"
            aria-label={label}
            autoComplete="off"
            inputMode="search"
            enterKeyHint="search"
            placeholder={placeholder}
            maxLength={maxLength}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            className="h-full"
          />
          <InputGroupAddon align="inline-start" className="pl-3">
            {isPending ? (
              <Spinner aria-label="Updating results" />
            ) : (
              <Search aria-hidden="true" />
            )}
          </InputGroupAddon>
          {value && (
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                size="icon-sm"
                aria-label="Clear search"
                onClick={() => {
                  onSearch("");
                  inputRef.current?.focus();
                }}
              >
                <X />
              </InputGroupButton>
            </InputGroupAddon>
          )}
        </InputGroup>
      </form>
    </search>
  );
}
