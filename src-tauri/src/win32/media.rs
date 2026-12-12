use super::MediaState;
use base64::Engine;
use windows::Media::Control::{
    GlobalSystemMediaTransportControlsSessionManager,
    GlobalSystemMediaTransportControlsSessionPlaybackStatus,
};
use windows::Storage::Streams::DataReader;

fn read_media_blocking() -> MediaState {
    let Ok(op) = GlobalSystemMediaTransportControlsSessionManager::RequestAsync() else {
        return MediaState::default();
    };
    let Ok(manager) = op.get() else {
        return MediaState::default();
    };
    let Ok(session) = manager.GetCurrentSession() else {
        return MediaState::default();
    };

    let source_app = session
        .SourceAppUserModelId()
        .map(|s| s.to_string())
        .unwrap_or_default();

    let is_playing = session
        .GetPlaybackInfo()
        .and_then(|info| info.PlaybackStatus())
        .map(|status| status == GlobalSystemMediaTransportControlsSessionPlaybackStatus::Playing)
        .unwrap_or(false);

    let Ok(props_op) = session.TryGetMediaPropertiesAsync() else {
        return MediaState::default();
    };
    let Ok(props) = props_op.get() else {
        return MediaState::default();
    };

    let title = props.Title().map(|s| s.to_string()).unwrap_or_default();
    let artist = props.Artist().map(|s| s.to_string()).unwrap_or_default();
    let album = props.AlbumTitle().map(|s| s.to_string()).unwrap_or_default();

    let mut thumbnail_base64 = None;
    if let Ok(thumb_ref) = props.Thumbnail() {
        if let Ok(open_op) = thumb_ref.OpenReadAsync() {
            if let Ok(stream) = open_op.get() {
                let size = stream.Size().unwrap_or(0).min(512 * 1024) as u32;
                if size > 0 {
                    if let Ok(input) = stream.GetInputStreamAt(0) {
                        if let Ok(reader) = DataReader::CreateDataReader(&input) {
                            if let Ok(load_op) = reader.LoadAsync(size) {
                                if load_op.get().is_ok() {
                                    let mut bytes = vec![0u8; size as usize];
                                    if reader.ReadBytes(&mut bytes).is_ok() {
                                        let encoded =
                                            base64::engine::general_purpose::STANDARD.encode(bytes);
                                        thumbnail_base64 =
                                            Some(format!("data:image/png;base64,{encoded}"));
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    MediaState {
        active: !title.is_empty() || !artist.is_empty(),
        title,
        artist,
        album,
        is_playing,
        thumbnail_base64,
        source_app,
    }
}

pub async fn get_media_state() -> MediaState {
    tokio::task::spawn_blocking(read_media_blocking)
        .await
        .unwrap_or_default()
}

pub async fn control_media(action: &str) -> Result<(), String> {
    let action = action.to_string();
    tokio::task::spawn_blocking(move || {
        let manager = GlobalSystemMediaTransportControlsSessionManager::RequestAsync()
            .map_err(|e| e.to_string())?
            .get()
            .map_err(|e| e.to_string())?;
        let session = manager
            .GetCurrentSession()
            .map_err(|e| format!("No active media session: {e}"))?;

        match action.as_str() {
            "toggle" => {
                let _ = session
                    .TryTogglePlayPauseAsync()
                    .map_err(|e| e.to_string())?
                    .get();
            }
            "next" => {
                let _ = session
                    .TrySkipNextAsync()
                    .map_err(|e| e.to_string())?
                    .get();
            }
            "prev" => {
                let _ = session
                    .TrySkipPreviousAsync()
                    .map_err(|e| e.to_string())?
                    .get();
            }
            _ => return Err(format!("Unsupported media action: {action}")),
        }
        Ok(())
    })
    .await
    .map_err(|e| e.to_string())?
}
