
import React from 'react';
import { QuadrantID } from '../types';

interface QuadrantProps {
  id: QuadrantID;
  title: string;
  subtitle: string;
}

const Quadrant: React.FC<QuadrantProps> = ({ title, subtitle }) => {
  return (
    <div className="flex flex-col h-full border-b border-r border-gray-100 last:border-0 md:[&:nth-child(2)]:border-r-0 md:[&:nth-child(3)]:border-b-0 md:[&:nth-child(4)]:border-0 p-10 select-none">
      <div className="opacity-40">
        <h3 className="text-[12px] font-bold tracking-[0.3em] uppercase text-gray-500 mb-2">{title}</h3>
        <p className="text-xs font-light text-gray-400 italic">{subtitle}</p>
      </div>
    </div>
  );
};

export default Quadrant;
