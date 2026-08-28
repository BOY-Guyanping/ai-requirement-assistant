# AI Requirement Assistant — Minimal UI Design

## Scope

Create a new React application using Vite and TypeScript. This iteration is frontend-only and must not call an AI service, backend, or DeepSeek API.

## Interface

The single-page interface contains:

- A heading identifying the requirement assistant.
- A controlled `textarea` for entering a requirement.
- A “生成技术方案” button.
- A result region that initially explains no result has been generated.

## State and interaction

`App.tsx` owns two React state values:

- `requirement` stores the current textarea value.
- `result` stores the text displayed in the result region.

Typing updates `requirement`. Clicking the button performs no network request; it updates `result` to a local placeholder explaining that technical-solution generation is not connected yet. Empty input may produce a local prompt asking the user to enter a requirement.

## Implementation constraints

- Use the official Vite React + TypeScript starter structure.
- Use plain CSS only.
- Add no Tailwind, component library, backend, API client, or unnecessary runtime dependency.
- Keep the implementation in the starter's existing `App.tsx` and CSS files unless a clear need emerges.

## Verification

- Install the starter dependencies.
- Run the production build to verify TypeScript and bundling.
- Start the Vite development server and confirm it reaches its ready state.
- Inspect the source and dependency manifest to confirm there is no API integration or unnecessary UI dependency.
