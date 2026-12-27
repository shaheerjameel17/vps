import { z } from "zod";

/**
 * A colleague, next to the work they do. The ids are there only for somebody who may open the
 * person's page: for everybody else a colleague is a name (GOV-006 D-081).
 */
export const colleague = z.strictObject({
  fullName: z.string(),
  id: z.uuid().optional(),
  publicId: z.string().optional(),
});
