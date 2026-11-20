"use client";

import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

/**
 * A card that summarises part of a draft, with a dialog to edit it.
 * Edits stay in the dialog until the owner presses Klar.
 */
export function EditDialogCard<Value>({
  title,
  value,
  onChange,
  disabled,
  summary,
  children,
}: {
  title: string;
  value: Value;
  onChange: (value: Value) => void;
  disabled: boolean;
  summary: ReactNode;
  children: (editing: Value, setEditing: (value: Value) => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(value);

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle className="text-lg">{title}</CardTitle>
        <CardAction>
          <Dialog
            open={open}
            onOpenChange={(next) => {
              if (next) setEditing(value);
              setOpen(next);
            }}
          >
            <DialogTrigger
              render={<Button variant="outline" size="sm" />}
              disabled={disabled}
              aria-label={`Redigera ${title}`}
            >
              Redigera
            </DialogTrigger>
            <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
              <form
                className="space-y-5"
                onSubmit={(event) => {
                  event.preventDefault();
                  // The dialog is portalled, but React still bubbles to the editor form.
                  event.stopPropagation();
                  onChange(editing);
                  setOpen(false);
                }}
              >
                <DialogHeader>
                  <DialogTitle>Redigera {title}</DialogTitle>
                </DialogHeader>
                {children(editing, setEditing)}
                <DialogFooter>
                  <DialogClose render={<Button variant="outline" />}>
                    Avbryt
                  </DialogClose>
                  <Button type="submit">Klar</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </CardAction>
      </CardHeader>
      <CardContent className="text-sm">{summary}</CardContent>
    </Card>
  );
}
