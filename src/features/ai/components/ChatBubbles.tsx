import type { ReactNode } from 'react'
import { Sparkles } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button, type ButtonProps } from '@/components/ui/button'

/**
 * Ask CORE AI's conversation pieces, built on shadcn/ui and its theme tokens so they follow the portal's light or
 * dark theme. Shared by the general chat and the loan and withdrawal chats.
 */

/** Core AI's avatar: the sparkle on the brand blue */
export function CoreAIAvatar({ size = 'sm', className }: { size?: 'sm' | 'md'; className?: string }) {
  return (
    <Avatar aria-hidden className={cn(size === 'md' ? 'h-9 w-9 rounded-xl' : 'mt-0.5 h-7 w-7 rounded-lg', className)}>
      <AvatarFallback className="rounded-[inherit] bg-primary text-primary-foreground">
        <Sparkles className={size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5'} />
      </AvatarFallback>
    </Avatar>
  )
}

/** Core AI's words */
export function AIBubble({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('rounded-2xl rounded-tl-md border border-border bg-muted/60 px-4 py-3', className)}>
      <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">{children}</p>
    </div>
  )
}

/** The participant's words: a soft blue tint with deep blue text, never the solid primary blue */
export function UserBubble({ children }: { children: ReactNode }) {
  return (
    <div className="flex justify-end">
      <div className="max-w-[78%] rounded-2xl rounded-tr-md border border-ring/25 bg-accent px-4 py-3">
        <p className="text-sm font-medium leading-relaxed text-accent-foreground">{children}</p>
      </div>
    </div>
  )
}

/** A suggestion or quick reply: nothing is sent until it is tapped */
export function SuggestionChip({ className, ...props }: ButtonProps) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className={cn('h-auto min-h-8 whitespace-normal rounded-full px-3 py-1.5 text-left text-xs font-medium text-foreground', className)}
      {...props}
    />
  )
}

/** Dots while Core AI is answering */
export function TypingBubble() {
  return (
    <div className="flex items-center gap-3">
      <CoreAIAvatar />
      <div className="flex items-center gap-1 rounded-2xl rounded-tl-md border border-border bg-muted/60 px-4 py-3">
        {[0, 1, 2].map((i) => (
          <span key={i} className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary motion-reduce:animate-none" style={{ animationDelay: `${i * 0.12}s` }} />
        ))}
      </div>
    </div>
  )
}
