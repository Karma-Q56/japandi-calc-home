import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { Switch } from "@/components/patron/Switch";
import {
  CHANNEL_LABEL,
  CHOICE_CHANNELS,
  MESSAGE_TOPICS,
  TOPIC_INFO,
  messageAllowed,
  type ChoiceChannel,
  type MessageChoices,
  type MessageTopic,
} from "@/config/message-topics";

type ChannelSwitch = {
  on: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  hint?: string;
};

/**
 * One restaurant's messages, as the guest sees them: SMS and push on or off for this place,
 * then each kind of message by SMS, push or email. Everything is on until the guest unticks it.
 * Used by the demo and the live guest screens; the caller saves the changes.
 */
export function MessageChoicesPanel({
  restaurantName,
  sms,
  push,
  choices,
  onChoice,
  busy = false,
  extra,
}: {
  restaurantName: string;
  sms: ChannelSwitch;
  push: ChannelSwitch;
  choices: MessageChoices | undefined;
  onChoice: (topic: MessageTopic, channel: ChoiceChannel, allowed: boolean) => void;
  busy?: boolean;
  extra?: ReactNode;
}) {
  const channelOn: Record<ChoiceChannel, boolean> = { sms: sms.on, push: push.on, email: true };
  return (
    <section className="gx-panel msg-settings" id="messages" aria-labelledby="msg-settings-title">
      <h2 id="msg-settings-title">Your messages</h2>
      <p className="gx-note">
        Choose what {restaurantName} sends you and how. Everything is on until you switch it off.
        Your card works either way.
      </p>

      <div className="msg-channels">
        <Switch
          label="SMS"
          hint={sms.hint ?? (sms.on ? "Texts to your phone" : "No texts from this place")}
          checked={sms.on}
          disabled={busy || sms.disabled === true}
          onChange={sms.onChange}
        />
        <Switch
          label="Push"
          hint={push.hint ?? (push.on ? "Alerts on this device" : "No alerts from this place")}
          checked={push.on}
          disabled={busy || push.disabled === true}
          onChange={push.onChange}
        />
        <p className="msg-email-note">
          <strong>Email</strong>
          <small>We don&apos;t send emails yet. Your choices are kept for when we do.</small>
        </p>
      </div>
      {extra}

      <div className="msg-grid" role="group" aria-label="What you get and how">
        <div className="msg-grid-head" aria-hidden="true">
          <span>Kind of message</span>
          {CHOICE_CHANNELS.map((channel) => (
            <span key={channel}>{CHANNEL_LABEL[channel]}</span>
          ))}
        </div>
        {MESSAGE_TOPICS.map((topic) => (
          <div
            className="msg-grid-row"
            key={topic}
            role="group"
            aria-label={TOPIC_INFO[topic].label}
          >
            <span className="msg-topic">
              <strong>{TOPIC_INFO[topic].label}</strong>
              <small>{TOPIC_INFO[topic].text}</small>
            </span>
            {CHOICE_CHANNELS.map((channel) => {
              const allowed = messageAllowed(choices, topic, channel);
              const off = !channelOn[channel];
              return (
                <label
                  key={channel}
                  className={`msg-chip${allowed && !off ? " is-on" : ""}${off ? " is-muted" : ""}`}
                >
                  <input
                    type="checkbox"
                    checked={allowed}
                    disabled={busy || off}
                    aria-label={`${TOPIC_INFO[topic].label} by ${CHANNEL_LABEL[channel]}`}
                    onChange={(event) => onChoice(topic, channel, event.target.checked)}
                  />
                  <span className="msg-chip-box" aria-hidden="true">
                    <Check size={14} strokeWidth={3} />
                  </span>
                  <span className="msg-chip-label">{CHANNEL_LABEL[channel]}</span>
                </label>
              );
            })}
          </div>
        ))}
      </div>
      {(!sms.on || !push.on) && (
        <p className="gx-note msg-muted-note">
          {!sms.on && !push.on
            ? "SMS and push are off for this place, so only email choices apply."
            : !sms.on
              ? "SMS is off for this place, so nothing comes by text."
              : "Push is off for this place, so nothing comes as an alert."}
        </p>
      )}
    </section>
  );
}
