/* Button. Styles: ./Button.css, loaded through src/styles/ui.css. */
import React from "react";
import type { LucideIcon } from "lucide-react";
import { Ic } from "../Icon/Icon";
import { cx } from "../utils";

type ButtonProps = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  /** primary: lime, the main action (and every button on a black header card). danger: solid red, for buttons that delete or sign out. danger-ghost: red text or icon only, for small deletes inside rows. */
  variant?: "secondary" | "primary" | "ghost" | "danger" | "danger-ghost";
  size?: "sm" | "md" | "lg";
  icon?: LucideIcon;
  iconRight?: LucideIcon;
  block?: boolean;
  /** Night theme: keep the dark fill (the page colour) instead of the white button. Same as default in the Sun theme. */
  dark?: boolean;
  children?: React.ReactNode;
};

export function Button({ variant = "secondary", size = "md", icon, iconRight, block, dark, className, children, type = "button", ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      {...rest}
      className={cx("ip-btn", variant !== "secondary" && `ip-btn-${variant}`, size !== "md" && `ip-btn-${size}`, block && "ip-btn-block", dark && "ip-btn-dark", className)}
    >
      {icon && <Ic icon={icon} size={size === "sm" ? 16 : 20} />}
      {children}
      {iconRight && <Ic icon={iconRight} size={size === "sm" ? 16 : 20} />}
    </button>
  );
}

export function IconButton({ icon, label, size = "md", variant = "secondary", className, ...rest }: Omit<ButtonProps, "children" | "iconRight" | "block"> & { icon: LucideIcon; label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...rest}
      className={cx("ip-btn ip-iconbtn", variant !== "secondary" && `ip-btn-${variant}`, size === "sm" && "ip-btn-sm", className)}
    >
      <Ic icon={icon} size={size === "sm" ? 16 : 20} />
    </button>
  );
}
