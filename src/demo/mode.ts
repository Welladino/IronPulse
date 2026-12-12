/* Demo switch. Kept free of imports so anything can read it without an import loop
 * (profile.ts → lib/plan → ai/client → here). */

let demoOn = false;
export const isDemo = () => demoOn;
export const setDemo = (on: boolean) => { demoOn = on; };
