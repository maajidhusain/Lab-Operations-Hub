import { useState } from "react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListSlaNotifications,
  useMarkSlaNotificationRead,
  useMarkAllSlaNotificationsRead,
  useDismissSlaNotification,
  useRunSlaNotificationCheck,
  getListSlaNotificationsQueryKey,
  listSlaNotifications,
} from "@workspace/api-client-react";
import { Bell, AlertTriangle, Timer, Check, X, RefreshCw } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";

function relativeTime(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const m = Math.floor(ms / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

export function NotificationsBell() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const params = { limit: 30 };
  const { data, isLoading, refetch, isFetching } = useListSlaNotifications(
    params,
    {
      query: {
        queryKey: getListSlaNotificationsQueryKey(params),
        queryFn: () => listSlaNotifications(params),
        refetchInterval: 60_000,
        refetchOnWindowFocus: true,
      },
    },
  );
  const markRead = useMarkSlaNotificationRead();
  const markAllRead = useMarkAllSlaNotificationsRead();
  const dismiss = useDismissSlaNotification();
  const runCheck = useRunSlaNotificationCheck();

  const items = data?.items ?? [];
  const unread = data?.unreadCount ?? 0;

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: getListSlaNotificationsQueryKey() });

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative h-9 w-9"
          data-testid="button-notifications"
        >
          <Bell className="h-4 w-4" />
          {unread > 0 && (
            <Badge
              variant="destructive"
              className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 text-[10px] font-semibold rounded-full flex items-center justify-center"
              data-testid="badge-notifications-unread"
            >
              {unread > 99 ? "99+" : unread}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-[380px] p-0"
        data-testid="popover-notifications"
      >
        <div className="flex items-center justify-between px-3 py-2 border-b">
          <div className="text-sm font-semibold">SLA Alerts</div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              disabled={runCheck.isPending || isFetching}
              onClick={async () => {
                await runCheck.mutateAsync();
                await refetch();
              }}
              data-testid="button-notifications-recheck"
            >
              <RefreshCw
                className={`h-3 w-3 mr-1 ${runCheck.isPending ? "animate-spin" : ""}`}
              />
              Check
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              disabled={unread === 0 || markAllRead.isPending}
              onClick={async () => {
                await markAllRead.mutateAsync();
                invalidate();
              }}
              data-testid="button-notifications-mark-all-read"
            >
              Mark all read
            </Button>
          </div>
        </div>
        <ScrollArea className="max-h-[420px]">
          {isLoading ? (
            <div className="p-6 text-center text-sm text-muted-foreground">
              Loading…
            </div>
          ) : items.length === 0 ? (
            <div className="p-8 text-center">
              <div className="mx-auto w-10 h-10 rounded-full bg-muted flex items-center justify-center mb-2">
                <Bell className="h-5 w-5 text-muted-foreground" />
              </div>
              <div className="text-sm font-medium">No SLA alerts</div>
              <div className="text-xs text-muted-foreground mt-1">
                You'll be notified here when a case becomes at-risk or overdue.
              </div>
            </div>
          ) : (
            <ul className="divide-y">
              {items.map((n) => {
                const isOverdue = n.status === "overdue";
                const isUnread = !n.readAt && !n.dismissed;
                return (
                  <li
                    key={n.id}
                    className={`p-3 flex gap-3 ${
                      isUnread ? "bg-primary/5" : ""
                    }`}
                    data-testid={`notification-item-${n.id}`}
                  >
                    <div
                      className={`mt-0.5 h-7 w-7 rounded-full flex items-center justify-center shrink-0 ${
                        isOverdue
                          ? "bg-destructive/10 text-destructive"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {isOverdue ? (
                        <AlertTriangle className="h-3.5 w-3.5" />
                      ) : (
                        <Timer className="h-3.5 w-3.5" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <Link
                          href={`/cases/${n.caseId}`}
                          onClick={() => {
                            if (isUnread) {
                              markRead.mutate(
                                { id: n.id },
                                { onSuccess: invalidate },
                              );
                            }
                            setOpen(false);
                          }}
                          className="font-mono text-xs font-semibold hover:text-primary truncate"
                        >
                          {n.caseNumber}
                        </Link>
                        <span className="text-[10px] uppercase tracking-wider text-muted-foreground shrink-0">
                          {relativeTime(n.createdAt)}
                        </span>
                      </div>
                      <div className="text-xs mt-0.5">
                        <span
                          className={`uppercase font-semibold ${
                            isOverdue ? "text-destructive" : "text-amber-700"
                          }`}
                        >
                          {isOverdue ? "Overdue" : "At Risk"}
                        </span>
                        <span className="text-muted-foreground">
                          {" "}
                          · Patient {n.patientInitials}
                        </span>
                      </div>
                      <div className="text-xs text-muted-foreground mt-1 line-clamp-2">
                        {n.reason}
                      </div>
                      <div className="flex gap-2 mt-1.5">
                        {isUnread && (
                          <button
                            className="text-[11px] text-muted-foreground hover:text-foreground inline-flex items-center"
                            onClick={() =>
                              markRead.mutate(
                                { id: n.id },
                                { onSuccess: invalidate },
                              )
                            }
                            data-testid={`button-mark-read-${n.id}`}
                          >
                            <Check className="h-3 w-3 mr-0.5" /> Mark read
                          </button>
                        )}
                        {!n.dismissed && (
                          <button
                            className="text-[11px] text-muted-foreground hover:text-foreground inline-flex items-center"
                            onClick={() =>
                              dismiss.mutate(
                                { id: n.id },
                                { onSuccess: invalidate },
                              )
                            }
                            data-testid={`button-dismiss-${n.id}`}
                          >
                            <X className="h-3 w-3 mr-0.5" /> Dismiss
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}
