import { useState, useMemo } from 'react'
import { DragDropProvider, useDraggable, useDroppable } from '@dnd-kit/react'
import { useSortable } from '@dnd-kit/react/sortable'
import { CollisionPriority } from '@dnd-kit/abstract'
import { move } from '@dnd-kit/helpers'

import './App.css'
import CheckEmpty from './assets/check-empty.svg'
import CheckFull from './assets/check-full.svg' 
import Delete from './assets/delete.svg'

import { wordSet } from './data/words'
import { sentenceSet } from './data/sentences'
import { TrigramModel } from './trigram'

function WordTile({ index, word, group, onclick }) {
  const { ref } = useSortable({
    id: word,
    index,
    type: 'tile',
    accept: 'tile',
    group
  })
  return (
    <div className='WordTile' onClick={onclick}>
      {word}
    </div>
  )
}

function WordCollectionBox({ wordSet, setWordCollection, activeSentence }) {
  const {ref} = useDroppable({
    id: 'c',
    type: 'group',
    accept: 'tile',
    collisionPriority: CollisionPriority.Low
  })
  const addWord = (word) => {
    setWordCollection((wordCollection) => {
      const newWordCollection = { ...wordCollection }
      newWordCollection[activeSentence] = [...(newWordCollection[activeSentence] || []), word]
      
      console.log('Adding word:', word, 'to sentence:', activeSentence)
      console.log('New word collection:', newWordCollection)
      return newWordCollection
    })
  }
  return (
    <div className='WordCollectionBox UIBox'>
      {wordSet.map((word, index) => (
        <WordTile key={index} index={index} word={word} group={'c'} onclick={() => addWord(word)} />
      ))}
    </div>
  )
}

function WordSentence({ id, words, setWordCollection, activeSentence, setActiveSentence }) {
  const { ref } = useDroppable({
    id,
    type: 'group',
    accept: 'tile',
    collisionPriority: CollisionPriority.Low
  })
  const bgStyle = {
    backgroundColor: activeSentence === id ? '#10540e' : null
  }
  const deleteSentence = () => {
    setWordCollection((wordCollection) => {
      const newWordCollection = { ...wordCollection }
      delete newWordCollection[id]
      return newWordCollection
    })
    if (activeSentence === id) {
      setActiveSentence('s0')
    }
  }
  const makeActive = () => {
    setActiveSentence(id)
  }
  return (
    <div className='WordSentence' ref={ref}>
      {/* {children} */}
      
      <div className='WordSentenceScroll' style={bgStyle}>
        {words.map((word, index) => (
          <WordTile key={index} index={index} word={word} group={id} />
        ))}
      </div>
      <div className='SentenceControls'>
        {activeSentence !== id && <img src={CheckEmpty} alt='Check Empty' onClick={makeActive} />}
        {activeSentence === id && <img src={CheckFull} alt='Check Full' />}
        <img src={Delete} alt='Delete' onClick={deleteSentence} />
      </div>
    </div>
  )
}

function GeneratorBox({ model, useDataset, setUseDataset }) {
  const [genText, setGenText] = useState('')
  const [temp, setTemp] = useState(0.8)

  const generateText = () => {
    const { text, isCopy } = model.generate({ temp: temp })
    console.log('Generated text:', text)
    setGenText(text.join(' '))

    // let showText = ''
    // setGenText(showText)
    // for (const w of text) {
    //   showText = showText + w + ' '
    //   setGenText(showText)
    // }
  }

  return (
    <div className='ModelBox UIBox' >
      {genText === '' ? <span className='GenInstr'>The model will generate text based on your sentences or the full dataset. Control the randomness with the "Temp" slider and hit "Generate" to start.</span> : genText}
      <div className='ModelControls'>
        <label htmlFor='tempSlider'>Temp: {temp}</label>
        <input type='range' id='tempSlider' className='Slider' min='0.2' max='2.0' step='0.2' value={temp} 
          onChange={(e) => setTemp(parseFloat(e.target.value))} />
        <label>Use Full Dataset?</label>
        {!useDataset && <img src={CheckEmpty} alt='Check Empty' onClick={() => setUseDataset(!useDataset)} />}
        {useDataset && <img src={CheckFull} alt='Check Full' onClick={() => setUseDataset(!useDataset)} />}
      </div>
      <button id='genBtn' onClick={generateText}>Generate</button>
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
      's5': [ ],
    }
  )
  // const [sentences, setSentences] = useState([[]])
  const [activeSentence, setActiveSentence] = useState('s0')

  // Trigram Model computation
  const [useFullDataset, setUseFullDataset] = useState(false)
  const dataset = useMemo(
    () => {
      if (useFullDataset) {
        let currentSet = Object.values(wordCollection).filter((words) => words.length > 0)
        .map((words) => words.map((w) => w.toLowerCase().trim()))
        .map((words) => words.join(" "))
        return [...currentSet, ...sentenceSet]
      } else {
        return Object.values(wordCollection).filter((words) => words.length > 0)
        .map((words) => words.map((w) => w.toLowerCase().trim()))
        .map((words) => words.join(" "))
      }
    }, [wordCollection, useFullDataset])
  console.log('Dataset for model:', dataset)
  const model = useMemo(
    () => new TrigramModel(dataset),
    [dataset]
  )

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
              <WordSentence key={id} id={id} 
                words={words} setWordCollection={setWordCollection}
                activeSentence={activeSentence} setActiveSentence={setActiveSentence}
              />
            ))}
            <span className='SentenceAdd' onClick={() => {
              const newId = `s${Object.keys(wordCollection).length}`
              console.log('Adding new sentence with id:', newId)
              setWordCollection((wordCollection) => ({
                ...wordCollection,
                [newId]: []
              }))
              console.log('New word collection:', wordCollection)
            }}>
              + Add Sentence
            </span>
          </div>

          <div className='DataBox UIBox'>
            <h3>Sentence Dataset</h3>
            {sentenceSet.map((sentence, index) => (
              <span key={index}>- "{sentence}"</span>
            ))}
          </div>
          <GeneratorBox model={model} userSentences={wordCollection} sentenceDataset={sentenceSet} 
            useDataset={useFullDataset} setUseDataset={setUseFullDataset}
          />
          
        </div>

        <WordCollectionBox wordSet={wordSet} wordCollection={wordCollection} 
          setWordCollection={setWordCollection} activeSentence={activeSentence}/>

        {/* <div className='WordCollectionBox UIBox'>
          {wordTiles}
        </div>*/}
      </DragDropProvider>
    </div>
  )
}

export default App
