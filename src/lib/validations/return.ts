import { z } from 'zod';

export const returnSchema = z.object({
  return_id: z.string().min(1, 'Return ID is required'),
  product_id: z.string().min(1, 'Product ID is required'),
  customer_comment: z.string().min(1, 'Customer comment is required'),
  return_date: z.string().optional(),
});

export type ReturnInput = z.infer<typeof returnSchema>;
