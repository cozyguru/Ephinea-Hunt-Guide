import { useState } from 'react';
import { Box, Cpu, Shield, Sword } from 'lucide-react';

export default function ItemIcon({ item, category, imageUrl }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (imageUrl && !imgFailed) {
    return (
      <div className="item-thumb-wrap">
        <img
          src={imageUrl}
          alt={item}
          className="item-thumb-img"
          loading="lazy"
          onError={() => setImgFailed(true)}
        />
      </div>
    );
  }

  let Icon = Box;
  let iconColor = '#ff3b5c';
  if (category === 'Weapon') {
    Icon = Sword;
    iconColor = '#fbbf24';
  } else if (category === 'Frame' || category === 'Barrier') {
    Icon = Shield;
    iconColor = '#38bdf8';
  } else if (category === 'Unit') {
    Icon = Cpu;
    iconColor = '#34d399';
  }

  return (
    <div className="item-thumb-wrap fallback" title="Rare Drop">
      <Icon size={18} color={iconColor} />
    </div>
  );
}
