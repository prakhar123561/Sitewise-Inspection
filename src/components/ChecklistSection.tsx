import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ChecklistAnswer, ChecklistState } from '../models/Inspection';

export function ChecklistSection({
  title,
  items,
  state,
  disabled,
  onAnswer,
}: {
  title: string;
  items: readonly { readonly id: string; readonly label: string }[];
  state: ChecklistState;
  disabled: boolean;
  onAnswer: (itemId: string, answer: ChecklistAnswer) => void;
}) {
  const answered = items.filter((item) => state[item.id]).length;

  return (
    <View style={styles.section}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.progress}>
        {answered} of {items.length} answered
      </Text>

      {items.map((item) => (
        <View key={item.id} style={styles.item}>
          <Text style={styles.label}>{item.label}</Text>
          <View style={styles.answers}>
            {(['pass', 'fail'] as const).map((answer) => {
              const active = state[item.id] === answer;
              return (
                <Pressable
                  key={answer}
                  disabled={disabled}
                  onPress={() => onAnswer(item.id, answer)}
                  style={[
                    styles.answer,
                    active && (answer === 'pass' ? styles.pass : styles.fail),
                    disabled && styles.disabled,
                  ]}
                >
                  <Text style={[styles.answerText, active && styles.answerActive]}>
                    {answer === 'pass' ? 'Pass' : 'Fail'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
}

// NFR-4: targets are at least 52 pixels tall for gloved use.
const styles = StyleSheet.create({
  section: { marginTop: 16 },
  title: { fontSize: 18, fontWeight: '700' },
  progress: { fontSize: 14, color: '#666', marginBottom: 8 },
  item: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#EEE' },
  label: { fontSize: 16, marginBottom: 8 },
  answers: { flexDirection: 'row', gap: 10 },
  answer: {
    flex: 1,
    minHeight: 52,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#1F4E79',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pass: { backgroundColor: '#1B7F3B', borderColor: '#1B7F3B' },
  fail: { backgroundColor: '#B00020', borderColor: '#B00020' },
  answerText: { fontSize: 16, color: '#1F4E79', fontWeight: '600' },
  answerActive: { color: '#FFFFFF' },
  disabled: { opacity: 0.5 },
});