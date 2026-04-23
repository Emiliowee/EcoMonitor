import { useState, useMemo } from "react";
import { Check, ChevronsUpDown, Map as MapIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { NAVOJOA_COLONIAS, type Colonia } from "@/lib/navojoa";

type Props = {
  cp?: string;
  value: Colonia | null;
  onChange: (c: Colonia) => void;
  onOpenMap?: () => void;
  disabled?: boolean;
};

export function ColoniaCombobox({ cp, value, onChange, onOpenMap, disabled }: Props) {
  const [open, setOpen] = useState(false);

  const { primary, others } = useMemo(() => {
    if (!cp) {
      return { primary: [] as Colonia[], others: NAVOJOA_COLONIAS };
    }
    const primary = NAVOJOA_COLONIAS.filter((c) => c.cp === cp);
    const others = NAVOJOA_COLONIAS.filter((c) => c.cp !== cp);
    return { primary, others };
  }, [cp]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className="w-full justify-between font-normal"
        >
          {value ? (
            <span className="truncate">{value.nombre}</span>
          ) : (
            <span className="text-muted-foreground">Selecciona tu colonia</span>
          )}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-[--radix-popover-trigger-width] p-0"
        align="start"
        sideOffset={4}
      >
        <Command>
          <CommandInput placeholder="Buscar colonia..." />
          <CommandList className="max-h-72">
            <CommandEmpty>No encontramos esa colonia.</CommandEmpty>
            {primary.length > 0 && (
              <CommandGroup heading={`En el CP ${cp}`}>
                {primary.map((c) => (
                  <CommandItem
                    key={`${c.cp}-${c.nombre}`}
                    value={`${c.nombre} ${c.cp}`}
                    onSelect={() => {
                      onChange(c);
                      setOpen(false);
                    }}
                  >
                    <Check
                      className={cn(
                        "mr-2 h-4 w-4",
                        value?.nombre === c.nombre ? "opacity-100" : "opacity-0",
                      )}
                    />
                    <span className="flex-1">{c.nombre}</span>
                    <span className="text-xs text-muted-foreground">{c.cp}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {others.length > 0 && (
              <CommandGroup heading={cp ? "Otras colonias de Navojoa" : "Todas las colonias"}>
                {others.map((c) => (
                  <CommandItem
                    key={`${c.cp}-${c.nombre}`}
                    value={`${c.nombre} ${c.cp}`}
                    onSelect={() => {
                      onChange(c);
                      setOpen(false);
                    }}
                  >
                    <Check
                      className={cn(
                        "mr-2 h-4 w-4",
                        value?.nombre === c.nombre ? "opacity-100" : "opacity-0",
                      )}
                    />
                    <span className="flex-1">{c.nombre}</span>
                    <span className="text-xs text-muted-foreground">{c.cp}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {onOpenMap && (
              <>
                <CommandSeparator />
                <CommandGroup>
                  <CommandItem
                    value="__no_encuentro__"
                    onSelect={() => {
                      setOpen(false);
                      onOpenMap();
                    }}
                    className="text-primary"
                  >
                    <MapIcon className="mr-2 h-4 w-4" />
                    <span className="flex-1 font-medium">No encuentro mi colonia</span>
                    <span className="text-xs text-muted-foreground">Marcar en mapa</span>
                  </CommandItem>
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
