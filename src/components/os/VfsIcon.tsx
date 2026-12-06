import React from 'react';
import {
  FileCode2,
  FileImage,
  FileMusic,
  FileText,
  Folder,
  Trash2,
} from 'lucide-react';
import { isAudioFileName, isImageFileName } from '../../services/vfs';
import { VfsNode } from '../../types/os';
import { AppIcon } from './AppIcon';

interface VfsIconProps {
  node: VfsNode;
  size?: number;
}

export const VfsIcon: React.FC<VfsIconProps> = ({ node, size = 34 }) => {
  if (node.meta?.targetAppId) {
    return <AppIcon appId={node.meta.targetAppId} size={size} />;
  }

  if (node.id === 'trash' || node.path === '/Trash') {
    return <Trash2 size={size} strokeWidth={1.7} color="#94a3b8" />;
  }

  if (node.type === 'folder') {
    return (
      <Folder
        size={size}
        strokeWidth={1.6}
        fill="rgba(79, 140, 255, 0.28)"
        color="#60a5fa"
      />
    );
  }

  if (isAudioFileName(node.name)) {
    return <FileMusic size={size} strokeWidth={1.7} color="#fb7185" />;
  }

  if (isImageFileName(node.name)) {
    return <FileImage size={size} strokeWidth={1.7} color="#34d399" />;
  }

  const ext = node.name.split('.').pop()?.toLowerCase() ?? '';
  if (['json', 'js', 'ts', 'tsx', 'jsx', 'css', 'html', 'sh'].includes(ext)) {
    return <FileCode2 size={size} strokeWidth={1.7} color="#a78bfa" />;
  }

  return <FileText size={size} strokeWidth={1.7} color="#cbd5e1" />;
};
