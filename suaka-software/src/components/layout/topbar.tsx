import { Button } from "@/src/components/ui/button";

export function TopBar() {
  return (
    <header className="fixed left-64 right-0 top-0 z-10 flex h-20 items-center justify-end border-b border-[#D0D5DD] bg-white px-6">
      <div className="flex items-center gap-4">
        <span className="text-sm font-normal text-[#1D2939]">
          example@email.com
        </span>
        <Button variant="danger">Logout</Button>
      </div>
    </header>
  );
}

export default TopBar;
