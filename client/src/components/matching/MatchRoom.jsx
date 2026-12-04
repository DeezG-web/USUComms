import { usePeerConnection } from '../../hooks/usePeerConnection';
import ChatSidebar from './ChatSidebar';
import LobbyView from './LobbyView';
import MediaControlsBar from './MediaControlsBar';
import SearchingView from './SearchingView';
import VideoContainer from './VideoContainer';

export default function MatchRoom() {
  const {
    uiState,
    myPeerId,
    peerStatus,
    peerError,
    retryPeerConnection,
    searchingStatus,
    countdown,
    remotePeer,
    remoteStream,
    messages,
    isSendingFile,
    media,
    startRandomSearch,
    cancelSearch,
    connectDirectlyToPeer,
    nextPeer,
    endCall,
    sendTextMessage,
    sendFileMessage,
    handleConnectedFriendAction,
  } = usePeerConnection();

  return (
    <div>
      <div className="mb-6">
        <span className="block text-[10px] font-extrabold tracking-[1.6px] text-sage">
          MEET SOMEONE NEW
        </span>
        <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-heading sm:text-3xl">
          Random Match
        </h1>
        <p className="mt-1 text-xs text-body sm:text-sm">
          Temukan koneksi spontan secara langsung (Peer-to-Peer) bersama mahasiswa USU lainnya.
        </p>
      </div>

      {/* STATE 1: LOBBY */}
      {uiState === 'lobby' && (
        <LobbyView
          myPeerId={myPeerId}
          peerStatus={peerStatus}
          peerError={peerError}
          onRetryPeer={retryPeerConnection}
          onStartRandomMatch={startRandomSearch}
          onConnectDirectly={connectDirectlyToPeer}
        />
      )}

      {/* STATE 2: SEARCHING */}
      {uiState === 'searching' && (
        <SearchingView
          statusText={searchingStatus}
          countdown={countdown}
          localStream={media.localStream}
          mediaMode={media.mediaMode}
          onCancel={() => cancelSearch('Pencarian dibatalkan.', 'info')}
        />
      )}

      {/* STATE 3: CONNECTED (Split-screen Video + P2P Chat) */}
      {uiState === 'connected' && (
        <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-[minmax(0,1.28fr)_minmax(310px,0.82fr)]">
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border-soft bg-white p-5 shadow-[0_10px_32px_rgba(38,61,53,0.04)]">
            <VideoContainer
              remotePeer={remotePeer}
              remoteStream={remoteStream}
              localStream={media.localStream}
              mediaMode={media.mediaMode}
              isCamOff={media.isCamOff}
              onFriendAction={handleConnectedFriendAction}
            />

            <MediaControlsBar
              hasAudioTrack={media.hasAudioTrack}
              hasVideoTrack={media.hasVideoTrack}
              isMicMuted={media.isMicMuted}
              isCamOff={media.isCamOff}
              onToggleMic={media.toggleMic}
              onToggleCam={media.toggleCam}
              onNextPeer={nextPeer}
              onEndCall={endCall}
            />
          </div>

          <ChatSidebar
            messages={messages}
            onSendText={sendTextMessage}
            onSendFile={sendFileMessage}
            sendingFile={isSendingFile}
            heightClass="h-[520px] lg:h-auto lg:min-h-[540px]"
          />
        </div>
      )}
    </div>
  );
}
