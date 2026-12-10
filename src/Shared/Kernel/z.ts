import { config, z } from 'zod'

// Hard rule 8: without this Zod compiles object parsers with the Function
// constructor, which the CSP forbids. A schema reads the flag once, when it is
// built, so every schema is built from the `z` this file hands out.
config({ jitless: true })

export { z }
