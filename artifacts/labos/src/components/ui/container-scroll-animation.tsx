import React, { useRef, useState, useEffect } from "react";
import { useScroll, useTransform, motion, MotionValue } from "framer-motion";

export const ContainerScroll = ({
  titleComponent,
  children,
}: {
  titleComponent: string | React.ReactNode;
  children: React.ReactNode;
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start end", "end start"],
  });
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth <= 768);
    };
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => {
      window.removeEventListener("resize", checkMobile);
    };
  }, []);

  const scaleDimensions = (): [number, number] => {
    return isMobile ? [0.7, 1] : [0.85, 1.08];
  };

  const rotate = useTransform(scrollYProgress, [0.05, 0.55], [35, 0]);
  const scale = useTransform(scrollYProgress, [0.05, 0.55], scaleDimensions());
  const translate = useTransform(scrollYProgress, [0.05, 0.55], [0, -80]);

  return (
    <div
      className="h-[42rem] md:h-[60rem] flex items-center justify-center relative p-2 md:p-10"
      ref={containerRef}
    >
      <div
        className="py-6 md:py-20 w-full relative"
        style={{ perspective: "1000px" }}
      >
        <Header translate={translate} titleComponent={titleComponent} />
        <Card rotate={rotate} translate={translate} scale={scale}>
          {children}
        </Card>
      </div>
    </div>
  );
};

export const Header = ({
  translate,
  titleComponent,
}: {
  translate: MotionValue<number>;
  titleComponent: string | React.ReactNode;
}) => {
  return (
    <motion.div
      style={{ translateY: translate }}
      className="max-w-5xl mx-auto text-center"
    >
      {titleComponent}
    </motion.div>
  );
};

export const Card = ({
  rotate,
  scale,
  children,
}: {
  rotate: MotionValue<number>;
  scale: MotionValue<number>;
  translate: MotionValue<number>;
  children: React.ReactNode;
}) => {
  return (
    <motion.div
      style={{
        rotateX: rotate,
        scale,
        willChange: "transform",
      }}
      className="max-w-6xl -mt-8 md:-mt-12 mx-auto h-[24rem] md:h-[42rem] w-full border-2 md:border-4 border-[#3D3C38] p-1.5 md:p-4 bg-[#222222] rounded-[18px] md:rounded-[24px] shadow-[0_30px_60px_-15px_rgba(0,0,0,0.35)]"
    >
      <div className="h-full w-full overflow-hidden rounded-xl bg-background md:rounded-xl">
        {children}
      </div>
    </motion.div>
  );
};
