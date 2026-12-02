import { Navbar } from '../../components/layout/Navbar';
import { Forbidden } from '../../components/auth/Forbidden';

export function ForbiddenPage() {
  return (
    <div className="min-h-screen bg-[#eef2f6]">
      <Navbar />
      <Forbidden />
    </div>
  );
}
