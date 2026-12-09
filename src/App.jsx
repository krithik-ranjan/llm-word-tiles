import { useState } from 'react'
import { DragDropProvider, useDraggable, useDroppable } from '@dnd-kit/react'
import { useSortable } from '@dnd-kit/react/sortable'
import { CollisionPriority } from '@dnd-kit/abstract'
import { move } from '@dnd-kit/helpers'

import './App.css'

import { wordSet } from './data/words'
import { TrigramModel } from './trigram'
import { useMemo } from 'react'

function WordTile({ index, word, group }) {
  const { ref } = useSortable({
    id: word,
    index,
    type: 'tile',
    accept: 'tile',
    group
  })
  return (
    <div className='WordTile' ref={ref}>
      {word}
    </div>
  )
}

function WordCollectionBox({ children }) {
  const {ref} = useDroppable({
    id: 'c',
    type: 'group',
    accept: 'tile',
    collisionPriority: CollisionPriority.Low
  })
  return (
    <div className='WordCollectionBox UIBox' ref={ref}>
      {children}
    </div>
  )
}

function WordSentence({ id, children }) {
  const { ref } = useDroppable({
    id,
    type: 'group',
    accept: 'tile',
    collisionPriority: CollisionPriority.Low
  })

  return (
    <div className='WordSentence' ref={ref}>
      {children}
    </div>
  )
}

// "Can the small dog climb the tree?",
// "The old man walks his dog every morning.",
// "The girl was tired, so she went to bed.",
// "We played games until the sun went down.",
// "There is a bird on the roof."

function App() {
  const [wordCollection, setWordCollection] = useState(
    {
      's0': ['can', 'the', 'small', 'dog', 'climb', 'the', 'tree'],
      's1': ['the', 'old', 'man', 'walks', 'his', 'dog', 'every', 'morning'],
      's2': ['the', 'girl', 'was', 'tired', 'so', 'she', 'went', 'to', 'bed'],
      's3': ['we', 'played', 'games', 'until', 'the', 'sun', 'went', 'down'],
      's4': ['there', 'is', 'a', 'bird', 'on', 'the', 'roof'],
    }
  )
  // const [sentences, setSentences] = useState([[]])
  const [activeSentence, setActiveSentence] = useState('s0')

  // Trigram Model computation
  const model = useMemo(
    () => new TrigramModel(wordCollection),
    [wordCollection]
  )
  const [genText, setGenText] = useState('Test')

  const generateText = () => {
    const { text, isCopy } = model.generate({ temp: 0.4 })
    let showText = ''
    setGenText(showText)
    for (const w of text) {
      showText = showText + w + ' '
      setGenText(showText)
    }
  }

  return (
    <div className='App'>
      <DragDropProvider
        onDragOver={(event) => {
          setWordCollection((wordCollection) => move(wordCollection, event))
        }}
      >
        <div className='TitleBox UIBox'>
          <h1>STOCHASTIC SCRABBLE</h1>
        </div>

        <div className='MidRow'>
          <div className='SentenceBox UIBox'>
            {Object.entries(wordCollection)
              .filter(([id]) => id !== 'c')
              .map(([id, words]) => (
              <WordSentence key={id} id={id}>
                {words.map((word, index) => (
                  <WordTile index={index} word={word} group={id} />
                ))}
              </WordSentence>
            ))}
          </div>
          <div className='ModelBox UIBox'>
            {genText}
            <button id='genBtn' onClick={generateText}>Generate</button>
          </div>
        </div>

        <WordCollectionBox>
          {wordSet.map((word, index) => (
            <WordTile index={index} word={word} group={'c'} />
          ))}
        </WordCollectionBox>
        {/* <div className='WordCollectionBox UIBox'>
          {wordTiles}
        </div>*/}
      </DragDropProvider>
    </div>
  )
}

export default App
