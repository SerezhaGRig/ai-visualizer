import { Edit2, Trash2 } from "lucide-react";
import type { BotConfig } from "../../api/bots.service";

interface BotCardProps {
  bot: BotConfig;
  onEdit: (bot: BotConfig) => void;
  onDelete: (botId: string, botName: string) => void;
}

export function BotCard({ bot, onEdit, onDelete }: BotCardProps) {
  return (
    <div className="group bg-card text-card-foreground p-6 rounded-lg border shadow-sm transition-all hover:shadow-md relative overflow-hidden flex flex-col justify-between">
      <div>
        <div className="flex items-start justify-between">
          <div>
            <h3 className="font-semibold text-lg">{bot.name}</h3>
            <p className="text-sm text-muted-foreground font-mono mt-0.5">ID: {bot.id}</p>
          </div>
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              type="button"
              onClick={() => onEdit(bot)}
              className="p-1.5 rounded-md hover:bg-secondary text-secondary-foreground cursor-pointer"
              title="View & Edit"
            >
              <Edit2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(bot.id, bot.name)}
              className="p-1.5 rounded-md hover:bg-destructive/10 text-destructive cursor-pointer"
              title="Delete Bot"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {bot.systemPrompt && (
          <p className="mt-3 text-sm text-muted-foreground line-clamp-2">
            {bot.systemPrompt}
          </p>
        )}
      </div>

      {bot.capabilities && bot.capabilities.length > 0 && (
        <div className="mt-5 flex gap-2 flex-wrap">
          {bot.capabilities.map((cap) => (
            <span
              key={cap}
              className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold border-transparent bg-secondary text-secondary-foreground"
            >
              {cap}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
