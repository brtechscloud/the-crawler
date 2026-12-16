import type { ComponentProps } from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

const styles = cva('btn', {
  variants: { variant: { default: '', primary: 'primary', icon: 'icon', quiet: 'quiet' } },
  defaultVariants: { variant: 'default' },
})

type Props = ComponentProps<'button'> & VariantProps<typeof styles> & { asChild?: boolean }

export function Button({ className, variant, asChild = false, ...props }: Props) {
  const Component = asChild ? Slot : 'button'
  return (
    <Component data-slot="button" className={twMerge(clsx(styles({ variant }), className))} {...props} />
  )
}
