import { Container, LinkButton } from "../components/ui";
import { Arch } from "../components/brand";

export default function NotFound() {
  return (
    <Container className="grid min-h-[60vh] place-items-center py-16 text-center">
      <div>
        <Arch className="mx-auto h-28 w-32 text-gold" />
        <h1 className="mt-4 text-3xl">الصفحة غير موجودة</h1>
        <p className="mt-2 text-muted">ربما نُقلت الصفحة أو أن الرابط غير صحيح.</p>
        <LinkButton to="/" className="mt-6">العودة إلى الرئيسية</LinkButton>
      </div>
    </Container>
  );
}
