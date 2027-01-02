'use client';

import { Lock, MessageSquareText } from 'lucide-react';
import { useState } from 'react';
import { useToast } from '../../../hooks/useToast';
import type { PostKitDto } from '../../../types/business/batches';
import type { ListingVideoDto } from '../../../types/business/listingVideos';
import { AppButton } from '../../ui/AppButton';
import { Dialog } from '../../ui/Dialog';
import { ToastContainer } from '../../ui/Toast';
import { useWorkspace } from '../shell/WorkspaceProvider';
import { PostKitBody } from './PostKitBody';

/** "Caption" under a finished video: opens the hook, caption and hashtags, written on the first tap. Locked without the Post Kit. */
export const VideoCaptionButton = ({ video }: { video: Pick<ListingVideoDto, 'id' | 'postKit'> }) => {
  const { me } = useWorkspace();
  const { toasts, toast, dismiss } = useToast();
  const [open, setOpen] = useState(false);
  const [written, setWritten] = useState<PostKitDto | null>(null);
  const allowed = Boolean(me?.plan?.postKit);
  const kit = written ?? video.postKit;
  const Icon = allowed || kit ? MessageSquareText : Lock;
  return (
    <>
      <AppButton variant="secondary" aria-haspopup="dialog" iconLeft={<Icon aria-hidden className="h-4 w-4" />} onClick={() => setOpen(true)}>Caption</AppButton>
      {open && (
        <Dialog open onClose={() => setOpen(false)} title="Caption" description="For TikTok and Instagram." className="max-h-[90vh] overflow-y-auto">
          <PostKitBody
            initialKit={kit}
            endpoint={`/api/app/listing-videos/${video.id}/post-kit`}
            product="brand"
            allowed={allowed}
            autoGenerate
            allowRewrite
            subject="this video"
            onGenerated={setWritten}
            onCopied={(what) => toast(`${what} copied`)}
          />
        </Dialog>
      )}
      <ToastContainer toasts={toasts} onDismiss={dismiss} />
    </>
  );
};
