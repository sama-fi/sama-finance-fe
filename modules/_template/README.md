# Module template (API + TanStack Query)

Copy this folder to `modules/<name>/`, then rename `Template`/`template`/`TEMPLATE` and the `/things` endpoint.

```
modules/<name>/
  page.tsx                  the screen (client component), composes components and hooks
  components/               presentational pieces used only by this module
  hooks/
    useFetchList<Name>.ts   useQuery for a list; owns its filter state
    useFetchDetail<Name>.ts useQuery for one record; `enabled` while the id is empty
    useMutate<Name>.ts      useMutation for writes; invalidates the list key on success
  types/<name>.ts           wire types (API) and view types (UI), plus the mapper between them
  utils/
    api.ts                  one function per endpoint, built on services/api.ts, nothing else
    constant.ts             <NAME>_QUERY_KEY, so a key is spelled once
```

Rules

- Components never call `fetch`. They call a hook; the hook calls `utils/api.ts`; that calls `services/api.ts`.
- `services/api.ts` returns `{ data, meta }` and throws `ApiError` (branch on `error.code`, never on `message`).
- Query keys are `[<NAME>_QUERY_KEY.X, ...params]`. Writes invalidate the list key.
- Money and amounts stay strings on the wire; convert once in the mapper in `types/`, not in components.
- No invented numbers: when the API has no value, the mapper yields `null` and the component shows an empty state.
- Fixtures belong to mock mode (`env.mock`) only, behind the hook, so a screen is not aware of the switch.
