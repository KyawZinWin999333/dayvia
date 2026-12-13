import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

const variants = cva('ui-button inline-flex items-center justify-center gap-2 font-medium', {
  variants: { variant: { primary: 'btn-primary', outline: 'btn-outline', icon: 'btn-icon' } },
  defaultVariants: { variant: 'primary' },
})
type Props = ComponentProps<'button'> & VariantProps<typeof variants> & { asChild?: boolean }
export function Button({ className, variant, asChild, ...props }: Props) {
  const Component = asChild ? Slot : 'button'
  return <Component className={cn(variants({ variant }), className)} {...props} />
}
