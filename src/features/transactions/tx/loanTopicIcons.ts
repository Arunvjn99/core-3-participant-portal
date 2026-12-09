import { BadgeCheck, CalendarClock, FileX2, Landmark, MessageCircleQuestion, Percent, type LucideIcon } from 'lucide-react'
import type { ServiceTopic } from '@/features/support/serviceCatalog'

/** One icon per loan or withdrawal request topic, shared by the nav menu and the Loans and Withdrawals page */
export const TOPIC_ICONS: Record<ServiceTopic, LucideIcon> = {
  loan_payoff: BadgeCheck,
  loan_payment: CalendarClock,
  payout_account: Landmark,
  tax_withholding: Percent,
  check: FileX2,
  question: MessageCircleQuestion,
}
