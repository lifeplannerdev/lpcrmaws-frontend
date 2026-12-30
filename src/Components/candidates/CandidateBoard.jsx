import React from 'react';
import { Link } from 'react-router-dom';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { CalendarClock } from 'lucide-react';
import { STAGES, companyLabel, stagesFor } from './stages';
import { formatWhen } from './format';
import { focusRing } from './parts';

function Card({ candidate: c, from, onMove }) {
  const targets = stagesFor(c);
  return (
    <>
      <Link to={`/candidates/${c.id}`} state={{ from }} className={`font-semibold text-sm text-gray-900 hover:text-indigo-700 break-words rounded ${focusRing}`}>
        {c.name}
      </Link>
      <p className="text-xs text-gray-600 break-words">{[c.opening_title || c.position_applied, companyLabel(c.company)].filter(Boolean).join(', ')}</p>
      {c.next_interview && (
        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-gray-800">
          <CalendarClock size={13} className="text-indigo-600 shrink-0" aria-hidden="true" />
          <span><span className="sr-only">Next interview </span>{formatWhen(c.next_interview.at)}</span>
        </p>
      )}
      {targets.length > 0 && (
        <select
          aria-label={`Move ${c.name} to another stage`}
          value=""
          onChange={(e) => onMove(c, e.target.value)}
          className={`mt-2 w-full min-h-[44px] sm:min-h-[36px] px-2 text-xs text-gray-700 bg-gray-50 border border-gray-200 rounded-lg ${focusRing}`}
        >
          <option value="" disabled>Move to...</option>
          {targets.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
      )}
    </>
  );
}

export default function CandidateBoard({ columns, counts, from, busy, onMove, onOpenStage }) {
  const drop = ({ draggableId, destination, source }) => {
    if (!destination || destination.droppableId === source.droppableId) return;
    const candidate = columns[source.droppableId].find((c) => String(c.id) === draggableId);
    if (stagesFor(candidate).some((s) => s.id === destination.droppableId)) onMove(candidate, destination.droppableId);
  };

  return (
    <DragDropContext onDragEnd={drop}>
      <div aria-busy={busy} className={`relative flex gap-4 overflow-x-auto pb-4 snap-x snap-proximity transition-opacity ${busy ? 'opacity-60' : ''}`}>
        {STAGES.map((stage) => {
          const cards = columns[stage.id] || [];
          const more = (counts[stage.id] || 0) - cards.length;
          return (
            <section key={stage.id} aria-label={`${stage.label} column`} className="shrink-0 w-[270px] snap-start flex flex-col bg-gray-100 rounded-xl">
              <div className={`px-3 py-2.5 rounded-t-xl border flex items-center justify-between text-sm font-semibold ${stage.badge}`}>
                <h2>{stage.label}</h2>
                <span className="tabular-nums">{counts[stage.id] || 0}</span>
              </div>
              <Droppable droppableId={stage.id}>
                {(area, { isDraggingOver }) => (
                  <ul
                    ref={area.innerRef}
                    {...area.droppableProps}
                    className={`flex-1 min-h-[140px] p-2 space-y-2 rounded-b-xl transition-colors ${isDraggingOver ? 'bg-indigo-50' : ''}`}
                  >
                    {cards.map((c, index) => (
                      <Draggable key={c.id} draggableId={String(c.id)} index={index} isDragDisabled={stagesFor(c).length === 0}>
                        {(drag, { isDragging }) => (
                          <li
                            ref={drag.innerRef}
                            {...drag.draggableProps}
                            {...drag.dragHandleProps}
                            className={`bg-white rounded-xl border border-gray-100 p-3 ${focusRing} ${isDragging ? 'shadow-lg ring-2 ring-indigo-500' : 'shadow-sm'}`}
                          >
                            <Card candidate={c} from={from} onMove={onMove} />
                          </li>
                        )}
                      </Draggable>
                    ))}
                    {area.placeholder}
                  </ul>
                )}
              </Droppable>
              {more > 0 && cards.length > 0 && (
                <button type="button" onClick={() => onOpenStage(stage.id)} className={`m-2 mt-0 min-h-[44px] text-sm font-medium text-indigo-700 hover:bg-indigo-50 rounded-lg ${focusRing}`}>
                  {more} more in the list
                </button>
              )}
            </section>
          );
        })}
      </div>
    </DragDropContext>
  );
}
