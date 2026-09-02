import { cn } from "@/lib/utils";
import { OrderStatus, PaymentStatus } from "@/data/admin/orders";

interface StatusBadgeProps {
  status: OrderStatus | PaymentStatus | "Active" | "Inactive" | "Scheduled" | "Expired" | "Draft" | "Archived";
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const getColors = () => {
    switch (status.toUpperCase()) {
      case "PAID":
      case "COMPLETED":
      case "CAPTURED":
      case "DELIVERED":
      case "ACTIVE":
        return "bg-green-100 text-green-700";
      case "PROCESSING":
      case "SHIPPED":
      case "CONFIRMED":
        return "bg-blue-100 text-blue-700";
      case "PENDING":
      case "PENDING_PAYMENT":
      case "SCHEDULED":
        return "bg-yellow-100 text-yellow-800";
      case "FAILED":
        return "bg-red-100 text-red-700";
      case "CANCELLED":
      case "REFUNDED":
      case "PARTIALLY_REFUNDED":
      case "UNPAID":
      case "INACTIVE":
      case "Expired":
      case "Archived":
        return "bg-gray-100 text-gray-600";
      case "Draft":
        return "bg-purple-100 text-purple-700";
      default:
        return "bg-gray-100 text-gray-700";
    }
  };

  let displayStatus = status.replace(/_/g, ' ');
  if (displayStatus.toUpperCase() === 'UNPAID') {
    displayStatus = 'Abandoned';
  }

  return (
    <span className={cn("px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap", getColors(), className)}>
      {displayStatus}
    </span>
  );
}
