import {
  BookOpen,
  Calculator,
  Calendar,
  Camera,
  Clock,
  CloudSun,
  Compass,
  Gamepad2,
  Heart,
  Images,
  Mail,
  MapPin,
  MessageCircle,
  Mic,
  Music,
  NotebookPen,
  Phone,
  Settings,
  ShoppingBag,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Avatar } from "@fidelly/ui/components/avatar";
import { IPhoneFrame } from "@/components/iphone-frame";

const TONES = {
  violet: "bg-device-foreground text-iso-violet-deep",
  butter: "bg-accent text-accent-foreground",
  light: "bg-device-light text-device-light-foreground",
  dark: "bg-device-matte text-device-foreground",
} as const;

interface HomeApp {
  readonly icon: LucideIcon;
  readonly tone: keyof typeof TONES;
}

const APPS: readonly HomeApp[] = [
  { icon: Calendar, tone: "light" },
  { icon: Images, tone: "butter" },
  { icon: Camera, tone: "dark" },
  { icon: Clock, tone: "dark" },
  { icon: MapPin, tone: "light" },
  { icon: CloudSun, tone: "violet" },
  { icon: NotebookPen, tone: "butter" },
  { icon: ShoppingBag, tone: "violet" },
  { icon: Wallet, tone: "dark" },
  { icon: Mail, tone: "violet" },
  { icon: Settings, tone: "light" },
  { icon: Calculator, tone: "dark" },
  { icon: BookOpen, tone: "butter" },
  { icon: Heart, tone: "violet" },
  { icon: Mic, tone: "dark" },
  { icon: Gamepad2, tone: "light" },
];

const DOCK: readonly HomeApp[] = [
  { icon: Phone, tone: "violet" },
  { icon: Compass, tone: "light" },
  { icon: MessageCircle, tone: "butter" },
  { icon: Music, tone: "dark" },
];

function AppIcon({ icon: Icon, tone }: HomeApp) {
  return (
    <span
      className={`grid aspect-square place-items-center rounded-[0.95rem] shadow-sm ${TONES[tone]}`}
    >
      <Icon className="size-6" strokeWidth={1.9} />
    </span>
  );
}

/**
 * The campaign as it arrives: an iPhone home screen with the wallet's notification on top, live
 * as the owner writes. As on the real pass, the title is the business name and the picture its
 * logo. Below `lg` only the top of the phone shows, so the form stays short.
 */
export function NotificationPreview({
  businessName,
  logoUrl,
  message,
  arrivals,
}: {
  readonly businessName: string;
  readonly logoUrl: string | null;
  readonly message: string;
  /** Goes up each time the notification should arrive again. */
  readonly arrivals: number;
}) {
  const t = useTranslations("campaigns");
  const empty = message === "";
  return (
    <figure
      aria-label={t("previewLabel")}
      className="flex max-h-80 justify-center overflow-hidden mask-b-from-75% px-1 lg:max-h-none lg:overflow-visible lg:mask-none"
    >
      <IPhoneFrame
        wallpaper={
          <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden bg-iso-violet">
            <span className="absolute -top-16 -right-24 size-72 rounded-full bg-iso-violet-back" />
            <span className="absolute -bottom-24 -left-20 size-80 rounded-full bg-iso-violet-deep" />
          </div>
        }
      >
        {/* A new key plays the arrival again: when a message starts and on each arrival, not on every key. */}
        <div
          key={empty ? "empty" : `message-${String(arrivals)}`}
          className="absolute inset-x-2 top-12 z-10 flex items-start gap-2.5 rounded-[1.4rem] bg-device-light p-3 text-device-light-foreground shadow-raised animate-[notification-arrive_700ms_250ms_both]"
        >
          {logoUrl ? (
            // Remote PNG from the public brand-assets bucket; next/image adds nothing here.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={logoUrl}
              alt=""
              className="size-9 shrink-0 rounded-[0.6rem] bg-device-foreground object-contain"
            />
          ) : (
            <Avatar name={businessName} tone="reward" className="size-9 rounded-[0.6rem]" />
          )}
          <div className="min-w-0 flex-1 text-[0.8rem] leading-[1.15rem]">
            <p className="flex items-baseline gap-2">
              <span className="truncate font-bold">{businessName}</span>
              <span className="ml-auto shrink-0 text-[0.68rem] text-device-light-foreground/75">
                {t("previewNow")}
              </span>
            </p>
            <p className={`break-words ${empty ? "text-device-light-foreground/75" : ""}`}>
              {empty ? t("previewEmpty") : message}
            </p>
          </div>
        </div>

        <div aria-hidden="true" className="flex flex-1 flex-col px-5 pt-8 pb-5">
          <div className="grid grid-cols-4 gap-x-4 gap-y-5">
            {APPS.map((app, index) => (
              <AppIcon key={index} {...app} />
            ))}
          </div>
          <div className="mt-auto mb-4 flex justify-center gap-1.5">
            <span className="size-1.5 rounded-full bg-device-foreground" />
            <span className="size-1.5 rounded-full bg-device-foreground/40" />
            <span className="size-1.5 rounded-full bg-device-foreground/40" />
          </div>
          <div className="-mx-2.5 grid grid-cols-4 gap-x-4 rounded-[1.7rem] bg-device-foreground/20 p-2.5">
            {DOCK.map((app, index) => (
              <AppIcon key={index} {...app} />
            ))}
          </div>
        </div>
      </IPhoneFrame>
    </figure>
  );
}
