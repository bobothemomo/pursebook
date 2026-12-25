import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n/I18nContext';
import { tt } from '../i18n/text';
import { getSpeechRecognitionLocale } from './voiceParser';
import { requestMicrophone } from './widgetBridge';

/** Speech to text. onText runs on every partial result, so the form fills while the user talks. */
export function useVoice(onText: (transcript: string) => void) {
  const { t: i18n, lang } = useI18n();
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);
  const recognition = useRef<any>(null);

  useEffect(() => () => recognition.current?.abort(), []);

  const start = async () => {
    setTranscript('');
    setError(null);
    const Recognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!Recognition) return setError(i18n.voiceNotSupported);
    if (!window.isSecureContext) return setError(tt('Browsers only allow the microphone on localhost or HTTPS pages.'));

    recognition.current?.abort();
    if (!(await requestMicrophone())) return setError(tt('Microphone access is blocked. Allow it in your browser or phone settings and try again.'));
    const r = new Recognition();
    r.continuous = false; // one sentence at a time
    r.interimResults = true;
    r.lang = getSpeechRecognitionLocale(lang);
    r.onstart = () => setListening(true);
    r.onend = () => setListening(false);
    r.onresult = (event: any) => {
      const text = Array.from(event.results, (result: any) => result[0].transcript).join(' ').trim();
      setTranscript(text);
      onText(text);
    };
    r.onerror = (event: any) => {
      setListening(false);
      if (event.error === 'aborted') return;
      const messages: Record<string, string> = {
        'not-allowed': tt('Microphone access is blocked. Allow it in your browser or phone settings and try again.'),
        network: tt('Could not reach the speech service. Check your internet connection.'),
        'audio-capture': tt('No microphone found.'),
        'no-speech': tt('Nothing was heard. Speak closer to the microphone and try again.'),
      };
      setError(messages[event.error] ?? tt('Speech error: {error}', { error: event.error }));
    };
    recognition.current = r;
    try {
      r.start();
    } catch (e) {
      setError(tt('Could not start the microphone.'));
    }
  };

  const stop = () => recognition.current?.stop();

  return { listening, transcript, error, start, stop, clear: () => { setTranscript(''); setError(null); } };
}
