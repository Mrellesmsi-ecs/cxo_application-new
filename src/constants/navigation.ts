import React from "react";
import { Ionicons } from "@expo/vector-icons";

export type PageName =
  | "Notifications"
  | "Agenda"
  | "Speakers"
  | "Sponsors"
  | "Venue"
  | "Attendance"
  | "Agenda Builder"
  | "Exhibit Booth";

export type IconName = React.ComponentProps<typeof Ionicons>["name"];

export type MenuItem = {
  label: string;
  icon: IconName;
  route?: string;
  page?: PageName;
  screen?: string;
};

export const MENU_GROUPS: { title: string; items: MenuItem[] }[] = [
  {
    title: "Menu",
    items: [
      { label: "Home", icon: "home-outline", route: "Home" },
      { label: "Search", icon: "search-outline", route: "Search" },
      { label: "Events", icon: "ticket-outline", route: "Events" },
      { label: "Profile", icon: "person-outline", route: "Profile" },
      {
        label: "Notifications",
        icon: "notifications-outline",
        page: "Notifications",
      },
    ],
  },
  {
    title: "Conference",
    items: [
      //{ label: "Agenda", icon: "calendar-outline", page: "Agenda" },
      { label: "Speakers", icon: "mic-outline", page: "Speakers" },
      { label: "Sponsors", icon: "ribbon-outline", page: "Sponsors" },
      //{ label: "Venue", icon: "location-outline", page: "Venue" },
    ],
  },
];

export const ATTENDANCE_ITEMS: MenuItem[] = [
  { label: "Attendance", icon: "checkbox-outline", page: "Attendance" },
  {
    label: "Agenda Builder",
    icon: "construct-outline",
    screen: "AgendaBuilder",
  },
  { label: "Exhibit Booth", icon: "storefront-outline", page: "Exhibit Booth" },
];
