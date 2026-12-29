"use client";
import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Check } from "lucide-react";
import {
  ColorOption,
  NoteColor,
} from "@/components/shadcn-space/blocks/note-application-01/types";
import { colorClasses, dotClasses } from "@/components/shadcn-space/blocks/note-application-01/data";

type Props = {
  colors: ColorOption[];
  onAddNote: (title: string, color: NoteColor) => void;
};

const AddNotes = ({ colors, onAddNote }: Props) => {
  const [openNoteModal, setOpenNoteModal] = useState(false);
  const [scolor, setScolor] = useState<NoteColor>("primary");
  const [title, setTitle] = useState("");

  const handleSave = () => {
    onAddNote(title, scolor);
    setOpenNoteModal(false);
    setTitle("");
    setScolor("primary");
  };

  return (
    <Dialog open={openNoteModal} onOpenChange={setOpenNoteModal}>
      <DialogTrigger render={<Button>Add Note</Button>} />
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add New Note</DialogTitle>
        </DialogHeader>

        <div className="space-y-2">
          <Textarea
            rows={5}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={`w-full ${colorClasses[scolor]}`}
            placeholder="Write your note here..."
          />
          <h6 className="text-base pt-4">Change Note Color</h6>
          <div className="flex gap-2 items-center">
            {colors.map((color) => (
              <div
                key={color.disp}
                onClick={() => setScolor(color.disp)}
                className={`h-7 w-7 flex justify-center items-center rounded-full cursor-pointer ${dotClasses[color.disp]}`}
              >
                {scolor === color.disp && (
                  <Check size={18} className="text-white" />
                )}
              </div>
            ))}
          </div>
        </div>

        <DialogFooter className="pt-4">
          <Button disabled={!title} onClick={handleSave}>
            Save
          </Button>
          <Button variant="outline" onClick={() => setOpenNoteModal(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default AddNotes;
