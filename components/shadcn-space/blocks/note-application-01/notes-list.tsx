"use client";
import { useState } from "react";
import { Trash2, SearchIcon } from "lucide-react";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from "@/components/ui/tooltip";
import { format } from "date-fns";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Note } from "@/components/shadcn-space/blocks/note-application-01/types";
import { colorClasses } from "@/components/shadcn-space/blocks/note-application-01/data";
import { Card } from "@/components/ui/card";

type Props = {
  notes: Note[];
  selectedNoteId: number | null;
  onSelectNote: (id: number) => void;
  onDeleteNote: (id: number) => void;
};

const Notelist = ({
  notes,
  selectedNoteId,
  onSelectNote,
  onDeleteNote,
}: Props) => {
  const [searchTerm, setSearchTerm] = useState("");

  const filteredNotes = notes.filter((note) =>
    note.title.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div className="shrink-0 px-6">
        <div className="relative w-full">
          <SearchIcon
            size={16}
            className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            className="pl-8"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search Notes..."
          />
        </div>
        <h6 className="text-base mt-6">All Notes</h6>
      </div>
      <ScrollArea className="flex-1 min-h-0 mt-4 px-6">
        <div className="flex flex-col gap-3 pe-2">
          {filteredNotes.length ? (
            filteredNotes.map((note) => (
              <Card
                key={note.id}
                className={`cursor-pointer relative p-4 ${colorClasses[note.color]} ${selectedNoteId === note.id ? "scale-100" : "scale-95"
                  } transition-transform duration-200`}
                onClick={() => onSelectNote(note.id)}
              >
                <h6 className="text-base truncate text-primary">
                  {note.title}
                </h6>
                <div className="flex items-center justify-between">
                  <p className="text-xs">
                    {format(new Date(note.datef), "MM/dd/yyyy")}
                  </p>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <Button
                            variant="ghost"
                            className="hover:text-destructive! hover:bg-transparent! text-black dark:text-white"
                            size="icon"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteNote(note.id);
                            }}
                            aria-label="Delete note"
                          >
                            <Trash2 size={18} />
                          </Button>
                        }
                      />
                      <TooltipContent>Delete</TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </div>
              </Card>
            ))
          ) : (
            <Alert variant="destructive">
              <AlertTitle>No Notes Found!</AlertTitle>
            </Alert>
          )}
        </div>
      </ScrollArea>
    </div>
  );
};

export default Notelist;
