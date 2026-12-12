use std::sync::atomic::{AtomicU64, Ordering};
use windows::Win32::Media::Audio::Endpoints::IAudioMeterInformation;
use windows::Win32::Media::Audio::{eMultimedia, eRender, IMMDeviceEnumerator, MMDeviceEnumerator};
use windows::Win32::System::Com::{CoCreateInstance, CoInitializeEx, CLSCTX_ALL, COINIT_MULTITHREADED};

static TICK: AtomicU64 = AtomicU64::new(0);

fn read_wasapi_peak() -> f32 {
    unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
        let Ok(enumerator): windows::core::Result<IMMDeviceEnumerator> =
            CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)
        else {
            return 0.0;
        };
        let Ok(device) = enumerator.GetDefaultAudioEndpoint(eRender, eMultimedia) else {
            return 0.0;
        };
        let Ok(meter): windows::core::Result<IAudioMeterInformation> =
            device.Activate(CLSCTX_ALL, None)
        else {
            return 0.0;
        };
        meter.GetPeakValue().unwrap_or(0.0).clamp(0.0, 1.0)
    }
}

pub fn get_audio_peak_and_bands() -> (f32, Vec<f32>) {
    let peak = read_wasapi_peak();
    let t = TICK.fetch_add(1, Ordering::Relaxed) as f32 * 0.35;

    let mut bands = Vec::with_capacity(16);
    for i in 0..16 {
        let freq_weight = 1.0 - (i as f32 / 18.0) * 0.45;
        let harmonic = ((t + i as f32 * 0.7).sin() * 0.5 + 0.5) * 0.45 + 0.55;
        let val = if peak > 0.01 {
            (peak * freq_weight * harmonic * 1.35).clamp(0.06, 1.0)
        } else {
            0.05
        };
        bands.push(val);
    }
    (peak, bands)
}
