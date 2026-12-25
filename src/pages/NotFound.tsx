import { useLocation, Link } from "react-router-dom";
import { useEffect } from "react";
import Scene from "@/components/Scene";
import LiveSprite from "@/components/LiveSprite";
import bg from "@/assets/art/bg-lost.webp";
import bgMd from "@/assets/art/bg-lost-md.webp";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <main className="relative flex min-h-screen items-center overflow-hidden bg-background px-5">
      <Scene src={bg} srcMd={bgMd} phoneFocus="72% 40%">
        <LiveSprite name="lantern" ms={110} x={64} y={16} w={9} move="float" trip={6} />
      </Scene>
      <div className="relative z-10 mx-auto w-full max-w-6xl">
        <h1 className="page-title">The track<br /><b>ends here</b></h1>
        <p className="page-lede">404. There is no page at this address.</p>
        <div className="mt-7 flex flex-wrap items-center gap-6">
          <Link to="/" className="cta">Take me home</Link>
          <Link to="/apps" className="about-link">See my apps</Link>
        </div>
      </div>
    </main>
  );
};

export default NotFound;
