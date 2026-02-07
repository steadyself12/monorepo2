/**
 * Samsara & After Care Flow
 *
 * Complete flow from Samsara session to After Care
 * Connected to backend for episode tracking
 */
import React, { useState, useEffect } from 'react';
import { SamsaraVoiceInput } from './samsara/SamsaraVoiceInput';
import { SamsaraTextInput } from './samsara/SamsaraTextInput';
import { FeelingsBefore } from './aftercare/FeelingsBefore';
import { FeelingsAfter } from './aftercare/FeelingsAfter';
import { CareLink } from './aftercare/CareLink';
import { QuoteScreen } from './aftercare/QuoteScreen';
import { useEpisodes, useUser } from '../services/hooks';

// ============================================
// TYPES
// ============================================
type FlowScreen =
  | 'voice-input'
  | 'text-input'
  | 'feelings-before'
  | 'feelings-after'
  | 'care-link'
  | 'quote';

export interface SamsaraFlowProps {
  /** Called when the entire flow is completed */
  onComplete?: () => void;
  /** Called when user exits the flow */
  onExit?: () => void;
  /** Initial screen to show */
  initialScreen?: FlowScreen;
  /** User's name for personalization */
  userName?: string;
}

// ============================================
// SAMSARA FLOW COMPONENT
// ============================================
export const SamsaraFlow: React.FC<SamsaraFlowProps> = ({
  onComplete,
  onExit,
  initialScreen = 'voice-input',
  userName = 'You',
}) => {
  const [currentScreen, setCurrentScreen] = useState<FlowScreen>(initialScreen);
  const [feelingBefore, setFeelingBefore] = useState<number>(0);
  const [feelingAfter, setFeelingAfter] = useState<number>(0);

  // Backend hooks
  const { profile } = useUser();
  const { currentEpisode, startEpisode, updateEpisode, endEpisode } = useEpisodes();

  // Use profile name if available
  const displayName = profile?.display_name || userName;

  // Create episode when flow starts
  useEffect(() => {
    const initEpisode = async () => {
      if (!currentEpisode) {
        try {
          await startEpisode({
            initialIntensity: 5, // Default middle intensity
          });
        } catch (error) {
          console.error('Failed to create episode:', error);
        }
      }
    };
    initEpisode();
  }, []);

  const handleClose = () => {
    onExit?.();
  };

  const handleHelp = () => {
    // Navigate to mental health hotlines
    console.log('Help requested');
  };

  // Navigate based on current screen
  const renderScreen = () => {
    switch (currentScreen) {
      case 'voice-input':
        return (
          <SamsaraVoiceInput
            onClose={handleClose}
            onHelp={handleHelp}
            onCantSpeak={() => setCurrentScreen('text-input')}
          />
        );

      case 'text-input':
        return (
          <SamsaraTextInput
            onClose={handleClose}
            onHelp={handleHelp}
            onSendMessage={(message) => {
              console.log('Message sent:', message);
              // Message is displayed in the component
            }}
            onMessageTap={() => {
              // Navigate to feelings-before when user taps after message is displayed
              setCurrentScreen('feelings-before');
            }}
            onCantType={() => setCurrentScreen('voice-input')}
          />
        );

      case 'feelings-before':
        return (
          <FeelingsBefore
            currentStep={2}
            totalSteps={3}
            onNext={async (value) => {
              setFeelingBefore(value);
              // Update episode with before rating (scale 0-5 to 1-10)
              if (currentEpisode) {
                try {
                  await updateEpisode({
                    currentIntensity: Math.round((5 - value) * 2) + 1, // Invert: 0=great=low intensity
                  });
                } catch (error) {
                  console.error('Failed to update episode:', error);
                }
              }
              setCurrentScreen('feelings-after');
            }}
          />
        );

      case 'feelings-after':
        return (
          <FeelingsAfter
            currentStep={2}
            totalSteps={3}
            onBack={() => setCurrentScreen('feelings-before')}
            onNext={async (value) => {
              setFeelingAfter(value);
              // End episode with after rating
              if (currentEpisode) {
                try {
                  await endEpisode({
                    finalIntensity: Math.round((5 - value) * 2) + 1, // Invert: 0=great=low intensity
                    aftercareRating: value,
                  });
                } catch (error) {
                  console.error('Failed to end episode:', error);
                }
              }
              setCurrentScreen('care-link');
            }}
          />
        );

      case 'care-link':
        return (
          <CareLink
            currentStep={3}
            totalSteps={3}
            onBack={() => setCurrentScreen('feelings-after')}
            onSendCareLink={(message) => {
              console.log('Care link sent:', message);
              setCurrentScreen('quote');
            }}
            onContinueWithoutSending={() => setCurrentScreen('quote')}
          />
        );

      case 'quote':
        return (
          <QuoteScreen
            onBack={() => setCurrentScreen('care-link')}
            onClose={handleClose}
            onGetBackIntoWorld={() => {
              onComplete?.();
            }}
            onStartSession={async () => {
              // Start a new session - create new episode
              try {
                await startEpisode({
                  initialIntensity: 5,
                });
              } catch (error) {
                console.error('Failed to create new episode:', error);
              }
              setCurrentScreen('voice-input');
            }}
            userName={displayName}
          />
        );

      default:
        return (
          <SamsaraVoiceInput
            onClose={handleClose}
            onHelp={handleHelp}
            onCantSpeak={() => setCurrentScreen('text-input')}
          />
        );
    }
  };

  return renderScreen();
};

export default SamsaraFlow;
