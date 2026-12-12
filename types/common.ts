/**
 * @file Common TypeScript Definitions - Generic helper types, async state discriminated unions, Server Action results, and pagination contracts.
 */

export type AsyncState<TData, TError = string> =
  | { readonly status: "idle" }
  | { readonly status: "loading"; readonly progress?: number }
  | { readonly status: "success"; readonly data: TData }
  | { readonly status: "error"; readonly error: TError };

export interface ActionResponse<TData> {
  readonly ok: boolean;
  readonly state: AsyncState<TData>;
  readonly timestamp: string;
}

export type ActionErrorCode =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "CONFLICT"
  | "AI_ERROR"
  | "QUOTA_EXCEEDED"
  | "INTERNAL_ERROR";

export interface ActionError {
  readonly code: ActionErrorCode;
  readonly message: string;
  readonly fieldErrors?: Readonly<Record<string, readonly string[]>>;
}

export type ActionResult<TData, TError = ActionError> =
  | { readonly ok: true; readonly data: TData }
  | { readonly ok: false; readonly error: TError };

export interface PaginatedResult<TItem> {
  readonly items: readonly TItem[];
  readonly total: number;
  readonly page: number;
  readonly pageSize: number;
  readonly hasMore: boolean;
}

export interface SelectOption<TValue extends string = string> {
  readonly value: TValue;
  readonly label: string;
  readonly description?: string;
}

export interface WithClassName {
  readonly className?: string;
}

export type ThemeTone = "light" | "dark" | "mist";
