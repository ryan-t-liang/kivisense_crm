---
name: kivisense-admin-design
description: Apply the established Kivisense CRM visual and interaction language when creating, changing, or reviewing admin UI. Use for CRM lists, record details, forms, tables, sheets, navigation, dashboards, and shared UI. Mature pages define product structure and behavior; the design system and shared shadcn/ui foundation define target implementation. External products are interaction references only.
---

# Kivisense Admin Design

Use this skill to preserve the CRM's existing design language, not to invent or expand a design system.

## Required source

Read [docs/DESIGN_SYSTEM.md](../../../docs/DESIGN_SYSTEM.md) before UI work. It is the only normative design document in this repository.

Read [docs/SHADCN_UI_MIGRATION.md](../../../docs/SHADCN_UI_MIGRATION.md) during the active foundation migration, then inspect the closest mature implementation:

- Lead List / Detail;
- Deal List / Detail;
- Customer / Member List / Detail;
- the migrated AppShell and shared CRM compositions;
- `tokens.css`, `app.css`, `components.css`.

Rendered accepted pages define the product's information hierarchy, density and behavior. The shared shadcn/ui implementation defines the target component architecture. Legacy Semi markup and class names are migration inputs, not patterns to copy. Module specifications, acceptance reports, QA evidence and historical UI notes are not visual standards.

## Working method

1. Classify the surface as AppShell, list, detail, form, table, dashboard or feedback state.
2. Find the closest mature Kivisense page.
3. Reuse its shared shadcn/ui primitive or CRM composition, density, action hierarchy and responsive behavior.
4. Add only the business-specific composition that the local pattern cannot express.

If no local pattern fits, propose the smallest shared extension. Do not derive a new visual language from an external product or a one-off module.

## Stable boundaries

- Tailwind CSS, source-owned shadcn/ui components, Radix primitives required by those components, Lucide icons and the current Kivisense semantic tokens are the component foundation.
- Semi Design is historical migration input only. Do not add Semi packages, adapter/theme imports, selectors or token references.
- Use existing CRM semantic tokens and shared compositions; do not duplicate approximate values in module CSS or hard-code a parallel palette in utility classes.
- Preserve the established AppShell, list surface, detail workspace, table and feedback patterns.
- Use a Dialog for simple record creation or editing, a Sheet for contextual complex work, and a full page for the complete record detail. Use a Wizard only for a genuinely ordered, dependent process.
- Keep enterprise density compact and readable.
- Preserve useful surface boundaries while avoiding decorative, nested or fragmented Cards.
- Use one clear primary action and move low-frequency operations into an existing secondary pattern.
- Keep developer prose, architecture notes and test language out of normal business screens.
- Do not change business models, routes, stores or permissions to satisfy a visual preference.
- Check `src/components/ui/` before adding a primitive and the shared CRM compositions before adding a domain pattern. Do not add a component, token, stylesheet or generalized rule unless the requested UI cannot be expressed with the current system.
- Preserve component accessibility contracts: labels, descriptions, focus order, keyboard behavior, dialog focus management and destructive confirmation semantics.

## External references

Only read [REFERENCES.md](REFERENCES.md) when the user explicitly names an external product or when no local interaction precedent exists. Extract an interaction principle only; the final visual result must still match the mature Kivisense CRM.
