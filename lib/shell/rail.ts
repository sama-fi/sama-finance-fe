/** Where the "sidebar collapsed" choice lives (the same key `useLocalFlag("collapsed")` reads). */
const RAIL_KEY = "sama.collapsed";

/**
 * Runs in the `<head>`, before the first paint: marks `<html>` as collapsed when the person collapsed the rail last time.
 * The layout reads that attribute straight from CSS, so a collapsed rail is already narrow on the first frame and nothing
 * has to slide into place once React has hydrated.
 */
export const RAIL_BOOT_SCRIPT = `(function(){try{if(localStorage.getItem(${JSON.stringify(RAIL_KEY)})==="1")document.documentElement.setAttribute("data-collapsed","")}catch(e){}})()`;

/** Keeps the `<html>` marker in step when the person toggles the rail. */
export const markRailCollapsed = (collapsed: boolean) =>
  document.documentElement.toggleAttribute("data-collapsed", collapsed);
